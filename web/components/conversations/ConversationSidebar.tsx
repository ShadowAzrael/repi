"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { MessageSquare, Plus } from "lucide-react"
import { api } from "@/lib/api"
import { cn } from "@/lib/utils"
import { Spinner } from "@/components/ui/spinner"
import type { ConversationSummary } from "@/lib/types"

interface ConversationSidebarProps {
  activeId: string | null
  onSelect: (id: string | null) => void
  refreshKey?: number  // bump to force a re-fetch (e.g. after sending a turn)
  // Conversation ids with a live investigation this session → show a spinner
  // on those rows in place of the message icon. Multiple rows can spin at
  // once since investigations run in parallel across conversations.
  activeInvestigatingIds?: Set<string>
  // The in-flight query text while a request is running. Drives an optimistic
  // spinning row so there's always a visible indicator — even before the
  // server has assigned (and the list has fetched) the conversation.
  pendingLabel?: string | null
  // Mobile-only drawer state. Ignored on md+ where the sidebar is always
  // visible inline. Undefined mobileOpen behaves as closed.
  mobileOpen?: boolean
  onMobileClose?: () => void
}

export function ConversationSidebar({ activeId, onSelect, refreshKey, activeInvestigatingIds, pendingLabel, mobileOpen, onMobileClose }: ConversationSidebarProps) {
  const [items, setItems] = useState<ConversationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api.conversations.list()
      .then((rows) => { if (!cancelled) { setItems(rows); setLoading(false) } })
      .catch((e) => { if (!cancelled) { setError(e.message); setLoading(false) } })
    return () => { cancelled = true }
  }, [refreshKey])

  // Show the optimistic pending row only while the active conversation hasn't
  // been listed yet (brand-new). Once it's in the list, that real row spins.
  const activeListed = activeId != null && items.some((c) => c.id === activeId)
  const showPending = !!pendingLabel && !activeListed

  function select(id: string | null) {
    onSelect(id)
    onMobileClose?.()
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={onMobileClose}
        />
      )}
      <aside
        className={cn(
          "bg-muted/30 flex-col w-72 fixed inset-y-0 left-0 z-50 transition-transform duration-200 ease-in-out",
          "md:static md:z-auto md:flex md:w-80 md:h-full md:border-r md:translate-x-0",
          mobileOpen ? "flex translate-x-0" : "hidden -translate-x-full",
        )}
      >
      <div className="p-4 border-b">
        <Button
          variant="outline"
          className="w-full justify-start h-10 px-4 py-2.5 text-sm font-medium"
          onClick={() => select(null)}
        >
          <Plus className="h-4 w-4 mr-2" />
          New conversation
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {loading && (
          <div className="px-4 py-3 text-xs text-muted-foreground">Loading…</div>
        )}
        {error && (
          <div className="px-4 py-3 text-xs text-destructive">Couldn&apos;t load: {error}</div>
        )}
        {!loading && !error && items.length === 0 && !showPending && (
          <div className="px-4 py-3 text-sm text-muted-foreground">
            No conversations yet. Send your first message →
          </div>
        )}
        {showPending && (
          <div className="w-full text-left px-4 py-3 text-sm flex items-start gap-3 bg-muted/50">
            <Spinner size="sm" className="mt-0.5 flex-shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 break-words leading-tight">{pendingLabel}</span>
              <span className="mt-1 block text-[10px] font-medium text-primary">Working…</span>
            </span>
          </div>
        )}
        {items.map((c, i) => (
          <button
            key={c.id}
            onClick={() => select(c.id)}
            className={cn(
              "w-full text-left px-4 py-3 text-sm flex items-start gap-3 hover:bg-muted transition-colors",
              activeId === c.id && "bg-muted font-semibold",
            )}
          >
            {activeInvestigatingIds?.has(c.id) || (!!pendingLabel && c.id === activeId) ? (
              <Spinner size="sm" className="mt-0.5 flex-shrink-0 text-primary" />
            ) : (
              <MessageSquare className="size-4 mt-0.5 flex-shrink-0 text-muted-foreground" />
            )}
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 break-words leading-tight">{c.title || "Untitled"}</span>
              <span className="flex items-center gap-1.5 mt-1">
                {i === 0 && (
                  <span className="inline-block rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                    Recent
                  </span>
                )}
                {c.project_name && (
                  <span className="text-xs text-muted-foreground">{c.project_name}</span>
                )}
              </span>
            </span>
          </button>
        ))}
      </div>
      </aside>
    </>
  )
}
