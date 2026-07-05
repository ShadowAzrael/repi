"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { API_BASE, api } from "@/lib/api"
import { isDemoMode } from "@/lib/public-mode"
import { ChatInput } from "@/components/chat/ChatInput"
import { ChatMessageView } from "@/components/chat/ChatMessage"
import { ConversationSidebar } from "@/components/conversations/ConversationSidebar"
import { InvestigationStepCard } from "@/components/investigation-step"
import { ProjectPicker } from "@/components/projects/ProjectPicker"
import { ProjectOverview, type SuggestedAction } from "@/components/projects/ProjectOverview"
import { useSSE } from "@/lib/sse"
import { ThinkingIndicator } from "@/components/chat/ThinkingIndicator"
import { CompiledAnswer } from "@/components/chat/CompiledAnswer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Sparkles, Menu } from "lucide-react"
import { toast } from "sonner"
import type { Step, Turn } from "@/lib/types"
import { DemoTour } from "@/components/demo/DemoTour"
import { DEMO_QUERY } from "@/components/demo/steps/InvestigationStep"

const DEMO_PROJECT_NAME = "Demo"

const DR_KEY = "repi.deepResearch"

// Token-budget proxy: number of recent turns to send to /chat as `history`.
// 6 covers a typical Q&A → followup → followup flow without bloating the prompt.
// No compaction, no summarisation — when it falls off it falls off. The
// `/investigate` path is intentionally stateless and ignores this.
const CHAT_HISTORY_TURNS = 6

// Pull the most recent assistant chat turn's cited chunks so the next /chat
// turn can bias retrieval toward the same service + time envelope. Stream 4
// followup awareness — the backend treats this as a soft hint and never
// overrides explicit intent.
function lastChatChunkIds(turns: Turn[]): string[] {
  for (let i = turns.length - 1; i >= 0; i--) {
    const t = turns[i]
    if (t.mode === "chat" && t.role === "assistant" && t.chunkIds && t.chunkIds.length > 0) {
      return t.chunkIds
    }
  }
  return []
}

function buildChatHistory(turns: Turn[]): { role: "user" | "assistant"; content: string }[] {
  // Treat both chat turns and completed investigation answers as conversation
  // history. An investigation that hasn't produced a final answer yet is
  // skipped (no useful text to feed the model).
  const flat: { role: "user" | "assistant"; content: string }[] = []
  for (const t of turns) {
    if (t.mode === "chat") {
      // Skip the empty placeholder we just pushed for the current turn.
      if (!t.content) continue
      flat.push({ role: t.role, content: t.content })
    } else if (t.mode === "investigate") {
      flat.push({ role: "user", content: t.query })
      if (t.finalAnswer) flat.push({ role: "assistant", content: t.finalAnswer })
    }
  }
  return flat.slice(-CHAT_HISTORY_TURNS)
}

export default function HomePage() {
  const demoMode = isDemoMode()
  const [demoInvestigationId, setDemoInvestigationId] = useState<string | null>(null)
  const [demoComplete, setDemoComplete] = useState(() => {
    if (typeof window === "undefined") return false
    return sessionStorage.getItem("repi.demoComplete") === "1"
  })
  const demoStartedRef = useRef(false)

  const [conversationId, setConversationId] = useState<string | null>(null)
  // Context-before-investigation: every conversation is scoped to a project.
  // null → show the picker (which auto-selects when only one project exists).
  const [project, setProject] = useState<{ id: string; name: string } | null>(null)
  const [deepResearch, setDeepResearch] = useState(false)
  const [pendingQuery, setPendingQuery] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<SuggestedAction[]>([])
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const [sidebarRefresh, setSidebarRefresh] = useState(0)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  // Conversation ids with a live investigation this session — drives the
  // sidebar's per-row loading spinner. Session-only (not persisted across
  // reload). Multiple investigations can run in parallel across different
  // conversations, so this is a set, not a single id. An id is removed only
  // when the InvestigateTurnView for that conversation reports the stream
  // settled (done/error) — switching away from a conversation does NOT clear
  // its entry, since the investigation keeps running server-side regardless
  // of which chat is currently open.
  const [activeInvestigatingConvIds, setActiveInvestigatingConvIds] = useState<Set<string>>(new Set())
  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  // Whether the view should keep itself pinned to the bottom as new content
  // (streaming investigation steps / chat deltas) grows. Flips to false when
  // the user scrolls up to read, so we don't yank them back down.
  const stickToBottom = useRef(true)

  // Demo mode: auto-select the pre-seeded "Demo" project (db/schema.sql) so
  // the picker is skipped and the dashboard mounts immediately under the
  // tour overlay. Never creates it here — POST /projects is blocked under
  // DEMO_MODE, so a missing "Demo" project is a deploy/seed bug, not
  // something the client can paper over by retrying.
  useEffect(() => {
    if (!demoMode || project) return
    let cancelled = false
    ;(async () => {
      try {
        const list: { id: string; name: string }[] = await api.projects.list()
        const demo = list.find((p) => p.name === DEMO_PROJECT_NAME)
        if (!demo) {
          if (!cancelled) toast.error("Demo project is missing — check the DB seed.")
          return
        }
        if (!cancelled) setProject({ id: demo.id, name: demo.name })
      } catch (e: any) {
        if (!cancelled) toast.error("Demo: could not init project: " + e.message)
      }
    })()
    return () => { cancelled = true }
  }, [demoMode, project])

  // Project-scoped suggested actions for the chat bar, for once a
  // conversation has messages (the empty-landing ProjectOverview below
  // isn't mounted then, so it can't supply these via its own callback).
  // While the landing overview IS mounted, it fetches this same endpoint
  // itself and reports back via onSuggestedActions — fetching it here too
  // would just be a duplicate GET /projects/{id}/overview.
  useEffect(() => {
    if (!project || turns.length === 0) return
    let cancelled = false
    api.projects.overview(project.id)
      .then((d: { suggested_actions?: SuggestedAction[] }) => {
        if (!cancelled) setSuggestions(d.suggested_actions ?? [])
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [project, turns.length])

  // Restore the sticky toggle from localStorage on mount.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(DR_KEY)
      if (stored === "1") setDeepResearch(true)
    } catch {}
  }, [])
  useEffect(() => {
    try { localStorage.setItem(DR_KEY, deepResearch ? "1" : "0") } catch {}
  }, [deepResearch])

  // New turn (the user just sent something, or a transcript loaded) → snap to
  // the bottom and re-arm bottom-sticking.
  useEffect(() => {
    stickToBottom.current = true
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [turns])

  // Follow streaming content (investigation steps / chat deltas) that grows
  // WITHOUT changing `turns`. A ResizeObserver on the content wrapper keeps the
  // view pinned to the bottom, but only while the user is already there.
  useEffect(() => {
    const el = scrollRef.current
    const content = contentRef.current
    if (!el || !content) return
    const ro = new ResizeObserver(() => {
      if (stickToBottom.current) el.scrollTop = el.scrollHeight
    })
    ro.observe(content)
    return () => ro.disconnect()
  }, [])

  // Track whether the user is parked near the bottom; drives `stickToBottom`.
  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    stickToBottom.current = distanceFromBottom < 80
  }

  // Load an existing conversation's transcript from the API.
  const loadConversation = useCallback(async (id: string | null) => {
    setConversationId(id)
    if (!id) {
      // New conversation → back to project selection (the picker auto-skips
      // itself when exactly one project exists).
      setProject(null)
      setTurns([])
      return
    }
    try {
      const detail = await api.conversations.get(id)
      setProject(
        detail.project_id
          ? { id: detail.project_id, name: detail.project_name ?? "Project" }
          : null,
      )
      const rendered: Turn[] = detail.turns.map((t: any, idx: number) => {
        if (t.mode === "chat") {
          return {
            mode: "chat" as const,
            role: t.role,
            content: t.content,
            chunkIds: t.chunk_ids,
            confidence: t.confidence,
          }
        }
        return {
          mode: "investigate" as const,
          id: `inv-${idx}-${t.id}`,
          investigationId: t.id,
          query: t.content,
        }
      })
      setTurns(rendered)
    } catch (e: any) {
      toast.error("Could not load conversation: " + e.message)
    }
  }, [])

  // Demo-only: kick off the locked investigation against the Demo project.
  // Idempotent — won't fire a second `/investigate` if we already have an id.
  const startDemoInvestigation = useCallback(() => {
    if (demoStartedRef.current) {
      console.debug("[demo] startDemoInvestigation: already started, id=", demoInvestigationId)
      return demoInvestigationId
    }
    if (!project) {
      console.debug("[demo] startDemoInvestigation: project not loaded yet, deferring")
      return null
    }
    demoStartedRef.current = true
    console.debug("[demo] startDemoInvestigation: firing /investigate for project", project.id)
    ;(async () => {
      try {
        const res = await api.investigations.create(DEMO_QUERY, undefined, project.id)
        console.debug("[demo] /investigate ok:", res)
        setDemoInvestigationId(res.id)
        if (res.conversation_id) {
          setConversationId(res.conversation_id)
          setActiveInvestigatingConvIds((prev) => new Set(prev).add(res.conversation_id))
        }
        setTurns((prev) => [
          ...prev,
          { mode: "chat", role: "user", content: DEMO_QUERY },
          { mode: "investigate", id: `inv-${res.id}`, investigationId: res.id, query: DEMO_QUERY },
        ])
        setSidebarRefresh((n) => n + 1)
        toast.success("Demo investigation started")
      } catch (e: any) {
        console.error("[demo] /investigate failed:", e)
        toast.error("Demo: investigation failed to start: " + e.message)
        demoStartedRef.current = false
      }
    })()
    return null
  }, [demoInvestigationId, project])

  const demoInvestigationDone = useMemo(
    () =>
      !!demoInvestigationId &&
      turns.some(
        (t) =>
          t.mode === "investigate" &&
          t.investigationId === demoInvestigationId &&
          !!t.finalAnswer,
      ),
    [demoInvestigationId, turns],
  )

  async function handleSend(query: string, dr: boolean) {
    setBusy(true)
    // Drives an optimistic spinning row in the sidebar from the instant we send
    // (before the server returns a conversation id), so there's always a visible
    // "working…" indicator. Cleared when the request settles.
    setPendingQuery(query)
    // Optimistic user turn render.
    setTurns((prev) => [
      ...prev,
      { mode: "chat", role: "user", content: query },
    ])

    if (dr) {
      // Toggle ON → kick off a real investigation, embed its SSE stream.
      try {
        const res = await api.investigations.create(query, conversationId ?? undefined, project?.id)
        const convId = res.conversation_id ?? conversationId
        if (!conversationId && res.conversation_id) {
          setConversationId(res.conversation_id)
        }
        // Mark this conversation as investigating so the sidebar shows a spinner
        // on its row until the stream settles (see InvestigateTurnView.onSettled).
        if (convId) setActiveInvestigatingConvIds((prev) => new Set(prev).add(convId))
        setTurns((prev) => [
          ...prev,
          {
            mode: "investigate",
            id: `inv-${res.id}`,
            investigationId: res.id,
            query,
          },
        ])
        setSidebarRefresh((n) => n + 1)
      } catch (e: any) {
        toast.error("Failed to start investigation: " + e.message)
      } finally {
        setBusy(false)
        setPendingQuery(null)
      }
      return
    }

    // Toggle OFF → /chat SSE. fetch streams the body; parse `data: …\n\n` lines.
    // Send last N turns as history so the server can keep the assistant
    // contextual across followups (lite — no DB lookup, no compaction).
    const history = buildChatHistory(turns)
    const previousChunkIds = lastChatChunkIds(turns)
    // Hoisted so `finally` can clear the sidebar row loader for this conversation.
    let lastConvId: string | null = null
    try {
      const resp = await fetch(`${API_BASE}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          conversation_id: conversationId ?? undefined,
          project_id: project?.id ?? undefined,
          history,
          previous_chunk_ids: previousChunkIds,
        }),
      })
      if (!resp.ok || !resp.body) {
        throw new Error(`HTTP ${resp.status}`)
      }

      // Push a placeholder assistant turn that we mutate in-place as deltas arrive.
      // The placeholder carries a unique pendingId so we can locate it by identity
      // regardless of how the turns array has grown since it was appended.
      const pendingId = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const findPending = (arr: Turn[]) =>
        arr.findIndex((t) => t.mode === "chat" && (t as any).pendingId === pendingId)
      setTurns((prev) => [
        ...prev,
        { mode: "chat", role: "assistant", content: "", chunkIds: [], confidence: null, streaming: true, pendingId, query } as any,
      ])

      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buf = ""
      let announced = false
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        const blocks = buf.split("\n\n")
        buf = blocks.pop() ?? ""
        for (const block of blocks) {
          if (!block.startsWith("data:")) continue
          const payload = block.slice(5).trim()
          if (!payload) continue
          try {
            const { type, data } = JSON.parse(payload)
            if (data?.conversation_id) {
              const cid: string = data.conversation_id
              lastConvId = cid
              if (!announced) {
                announced = true
                // Pin the id and reveal the row in the sidebar the moment the
                // server reports it (an early `meta` event) — robust against
                // navigating away before the answer finishes streaming. The
                // row also shows a loader until the stream settles.
                setConversationId((prev) => prev ?? cid)
                setActiveInvestigatingConvIds((prev) => new Set(prev).add(cid))
                setSidebarRefresh((n) => n + 1)
              }
            }
            if (type === "delta") {
              setTurns((prev) => {
                const idx = findPending(prev)
                if (idx < 0) return prev
                const next = [...prev]
                const cur = next[idx] as any
                next[idx] = { ...cur, content: (cur.content || "") + data.text, streaming: false }
                return next
              })
            } else if (type === "clarify") {
              setTurns((prev) => {
                const idx = findPending(prev)
                if (idx < 0) return prev
                const next = [...prev]
                next[idx] = {
                  mode: "chat",
                  role: "assistant",
                  content: data.question,
                  isClarification: true,
                  confidence: "low",
                  chunkIds: [],
                  pendingId,
                } as any
                return next
              })
            } else if (type === "done") {
              setTurns((prev) => {
                const idx = findPending(prev)
                if (idx < 0) return prev
                const next = [...prev]
                const cur = next[idx] as any
                next[idx] = {
                  ...cur,
                  chunkIds: data.chunk_ids ?? [],
                  confidence: data.confidence ?? null,
                  clusters: data.clusters ?? [],
                  timeline: data.timeline ?? [],
                  citedChunks: data.cited_chunks ?? [],
                  streaming: false,
                }
                return next
              })
            } else if (type === "error") {
              toast.error("Chat error: " + data.message)
            }
          } catch (e) {
            console.error("Failed to parse SSE block", e, block)
          }
        }
      }
      setConversationId((prev) => prev ?? lastConvId)
      setSidebarRefresh((n) => n + 1)
    } catch (e: any) {
      toast.error("Chat failed: " + e.message)
    } finally {
      setBusy(false)
      setPendingQuery(null)
      // Clear the sidebar row loader once the stream has settled (done/error).
      const cid = lastConvId
      if (cid) {
        setActiveInvestigatingConvIds((prev) => {
          if (!prev.has(cid)) return prev
          const next = new Set(prev)
          next.delete(cid)
          return next
        })
      }
    }
  }

  const empty = turns.length === 0

  function handleCommand(command: string) {
    const [cmd, ...args] = command.trim().split(/\s+/)
    if (cmd === "info") {
      const windowArg = args[0]
      setTurns((prev) => [
        ...prev,
        { mode: "chat", role: "user", content: `/${command}` },
        { mode: "command", command: "info", window: windowArg },
      ])
    }
  }

  // New chat, no project yet → step 1 of the flow: pick (or create) a project.
  // Demo mode skips this: the auto-select effect above is resolving the
  // Demo project; render an empty shell with the overlay on top so the user
  // sees the SeedingStep immediately instead of the picker flash.
  // Rendered at the same position across both branches below so React
  // reconciles it as a prop update (projectId "" -> real id) instead of an
  // unmount/remount when the Demo project finishes resolving — otherwise the
  // overlay's entrance animation replays and looks like a double flicker.
  const demoOverlay = demoMode && !demoComplete && (
    <Suspense fallback={null}>
      <DemoTour
        projectId={project?.id ?? ""}
        onStartInvestigation={startDemoInvestigation}
        investigationStarted={!!demoInvestigationId}
        investigationDone={demoInvestigationDone}
        onDismiss={() => { setDemoComplete(true); sessionStorage.setItem("repi.demoComplete", "1") }}
      />
    </Suspense>
  )

  if (!conversationId && !project) {
    return (
      <>
        {demoOverlay}
        <div className="flex flex-1 min-h-0 overflow-hidden flex-col md:flex-row">
          <ConversationSidebar
            activeId={conversationId}
            onSelect={loadConversation}
            refreshKey={sidebarRefresh}
            mobileOpen={mobileSidebarOpen}
            onMobileClose={() => setMobileSidebarOpen(false)}
          />
          <main className="flex-1 flex flex-col min-h-0">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden m-2 self-start"
              aria-label="Open conversations"
              onClick={() => setMobileSidebarOpen(true)}
            >
              <Menu className="size-5" />
            </Button>
            {demoMode ? null : (
              <ProjectPicker onSelect={(p) => setProject({ id: p.id, name: p.name })} />
            )}
          </main>
        </div>
      </>
    )
  }

  return (
    <>
      {demoOverlay}
      <div className="flex h-[calc(100vh-3.5rem)] overflow-hidden flex-col md:flex-row">
      <ConversationSidebar
        activeId={conversationId}
        onSelect={loadConversation}
        refreshKey={sidebarRefresh}
        activeInvestigatingIds={activeInvestigatingConvIds}
        pendingLabel={pendingQuery}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />
      <main className="flex-1 flex flex-col min-h-0">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden m-2 self-start shrink-0"
          aria-label="Open conversations"
          onClick={() => setMobileSidebarOpen(true)}
        >
          <Menu className="size-5" />
        </Button>
        <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto">
          <div ref={contentRef} className="py-6 space-y-4">
          {empty ? (
            // Timeline-first landing: no empty chat screen. The overview
            // answers "what happened recently?" before the user types.
            project ? (
              <ProjectOverview
                projectId={project.id}
                projectName={project.name}
                onSuggestedActions={setSuggestions}
              />
            ) : null
          ) : (
            turns.map((t, i) =>
              t.mode === "chat" ? (
                <ChatMessageView
                  key={i}
                  {...t}
                  onInvestigateDeeper={(q) => {
                    setDeepResearch(true)
                    handleSend(q, true)
                  }}
                />
              ) : t.mode === "command" ? (
                t.command === "info" && project ? (
                  <ProjectOverview
                    key={`cmd-${i}`}
                    projectId={project.id}
                    projectName={project.name}
                    window={t.window}
                  />
                ) : null
              ) : (
                <InvestigateTurnView
                  key={t.id}
                  investigationId={t.investigationId}
                  alreadyHoisted={!!t.finalAnswer}
                  onSettled={() => {
                    if (!conversationId) return
                    setActiveInvestigatingConvIds((prev) => {
                      if (!prev.has(conversationId)) return prev
                      const next = new Set(prev)
                      next.delete(conversationId)
                      return next
                    })
                  }}
                  onComplete={(finalAnswer) => {
                    setTurns((prev) => {
                      const idx = prev.findIndex(
                        (p) => p.mode === "investigate" && p.id === t.id,
                      )
                      if (idx < 0) return prev
                      const cur = prev[idx]
                      if (cur.mode !== "investigate" || cur.finalAnswer) return prev
                      const next = [...prev]
                      next[idx] = { ...cur, finalAnswer }
                      return next
                    })
                  }}
                />
              ),
            )
          )}
          </div>
        </div>
        <ChatInput
          deepResearch={deepResearch}
          onDeepResearchChange={setDeepResearch}
          onSend={handleSend}
          onCommand={handleCommand}
          suggestions={suggestions}
          busy={busy}
        />
      </main>
      </div>
    </>
  )
}

// ── Embedded investigation view ──────────────────────────────────────────────
// Renders the live SSE step stream for an investigation triggered from this
// chat. Reuses the same hook the standalone /investigations/[id] page uses.

interface InvestigateTurnViewProps {
  investigationId: string
  alreadyHoisted: boolean
  onComplete: (finalAnswer: string) => void
  onSettled?: () => void
}

function InvestigateTurnView({ investigationId, alreadyHoisted, onComplete, onSettled }: InvestigateTurnViewProps) {
  const streamUrl = `${API_BASE}/investigations/${investigationId}/stream`
  const { steps, answer, error, done, clarificationQuestion, awaitingClarification, phase, reconnecting } = useSSE(streamUrl)

  // Hoist the final answer into the parent's turns state once, so the next
  // /chat turn can include it as history context.
  useEffect(() => {
    if (done && answer && !alreadyHoisted) onComplete(answer)
  }, [done, answer, alreadyHoisted, onComplete])

  // Stream reached a terminal state (answered, errored, or otherwise done) →
  // let the parent clear the sidebar "investigating" spinner.
  useEffect(() => {
    if (done || error) onSettled?.()
  }, [done, error, onSettled])

  // Renders as the assistant-side response of a chat turn. The user-side
  // bubble is owned by the parent (the optimistic push in handleSend) — this
  // component is purely "what the assistant did to answer."
  return (
    <div className="max-w-3xl mx-auto px-4 flex gap-3 justify-start">
      <div className="flex-shrink-0 size-8 rounded-full bg-primary/10 flex items-center justify-center mt-1">
        <Sparkles className="size-4 text-primary" />
      </div>
      <div className="max-w-[85%] flex-1 rounded-2xl border bg-card/50 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Investigate</span>
          <Badge variant="outline" className="ml-1 text-[10px]">
            {phase ?? (done ? "done" : "starting…")}
          </Badge>
        </div>
        {clarificationQuestion && (
          <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs">
            Awaiting clarification: {clarificationQuestion}
          </div>
        )}
        <div className="space-y-2">
          {steps.map((s: Step, idx: number) => (
            <InvestigationStepCard
              key={s.step_number}
              step={s}
              isActive={idx === steps.length - 1 && !done && !error && !awaitingClarification}
            />
          ))}
        </div>
        {!done && !error && !awaitingClarification && (
          <ThinkingIndicator phase={phase} lastStep={steps[steps.length - 1]} reconnecting={reconnecting} />
        )}
        {answer && <CompiledAnswer answer={answer} />}
        {error && (
          <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
            {error}
          </div>
        )}
      </div>
    </div>
  )
}
