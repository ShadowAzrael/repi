"use client"

import { useState, useCallback, useRef } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { MessageSquare, Microscope, Send } from "lucide-react"
import { DeepResearchToggle } from "./DeepResearchToggle"
import { CommandPicker, getFilteredCommands } from "./CommandPicker"
import type { SuggestedAction } from "@/components/projects/ProjectOverview"

interface ChatInputProps {
  deepResearch: boolean
  onDeepResearchChange: (next: boolean) => void
  onSend: (query: string, deepResearch: boolean) => void
  onCommand?: (command: string) => void
  suggestions?: SuggestedAction[]
  disabled?: boolean
  busy?: boolean
}

export function ChatInput({
  deepResearch,
  onDeepResearchChange,
  onSend,
  onCommand,
  suggestions = [],
  disabled,
  busy,
}: ChatInputProps) {
  const [text, setText] = useState("")
  const [pickerIndex, setPickerIndex] = useState(0)
  const [focused, setFocused] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Suggestion click just stages the query in the input (and flips Deep
  // Research on for investigate-kind actions) — it does NOT submit. The user
  // reviews/edits and sends themselves.
  const applySuggestion = (a: SuggestedAction) => {
    setText(a.query)
    onDeepResearchChange(a.kind === "investigate")
    requestAnimationFrame(() => {
      const el = textareaRef.current
      if (el) {
        el.focus()
        el.setSelectionRange(el.value.length, el.value.length)
      }
    })
  }

  const isSlash = text.startsWith("/")
  const slashFilter = isSlash ? text.slice(1) : ""
  const showPicker = isSlash && !text.includes(" ")
  const filtered = showPicker ? getFilteredCommands(slashFilter) : []
  const pickerVisible = filtered.length > 0

  // Expand the bar to surface project suggestions while the input is focused
  // and empty — keeps the resting UI uncluttered. Hidden once you start typing
  // or the slash-command picker takes over.
  const showSuggestions = focused && !text.trim() && !pickerVisible && suggestions.length > 0

  const executeCommand = useCallback((cmdName: string) => {
    setText("")
    setPickerIndex(0)
    onCommand?.(cmdName)
  }, [onCommand])

  function submit() {
    const trimmed = text.trim()
    if (!trimmed || disabled) return

    if (trimmed.startsWith("/")) {
      const cmdName = trimmed.slice(1).split(/\s/)[0]
      const match = getFilteredCommands(cmdName).find((c) => c.name === cmdName)
      if (match) {
        executeCommand(trimmed.slice(1))
        return
      }
    }

    onSend(trimmed, deepResearch)
    setText("")
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (pickerVisible) {
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setPickerIndex((i) => Math.min(i + 1, filtered.length - 1))
        return
      }
      if (e.key === "ArrowUp") {
        e.preventDefault()
        setPickerIndex((i) => Math.max(i - 1, 0))
        return
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault()
        executeCommand(filtered[pickerIndex].name)
        return
      }
      if (e.key === "Escape") {
        e.preventDefault()
        setText("")
        return
      }
    }

    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className="border-t bg-background/90 backdrop-blur-sm p-4">
      <div className="max-w-3xl mx-auto">
        <div className="relative rounded-2xl border border-border shadow-sm focus-within:ring-2 focus-within:ring-primary/20">
          {pickerVisible && (
            <CommandPicker
              filter={slashFilter}
              onSelect={executeCommand}
              onDismiss={() => setText("")}
              activeIndex={pickerIndex}
              onActiveIndexChange={setPickerIndex}
            />
          )}
          <AnimatePresence initial={false}>
            {showSuggestions && (
              <motion.div
                key="suggestions"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                className="overflow-hidden"
              >
                <div className="px-3 pt-3 pb-2">
                  <div className="mb-1.5 px-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    Suggestions
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.map((a, i) => (
                      <button
                        key={i}
                        type="button"
                        // Keep the textarea focused so the click lands before blur
                        // collapses this panel.
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applySuggestion(a)}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full border text-xs text-foreground/90 hover:bg-muted transition-colors"
                      >
                        {a.kind === "investigate" ? (
                          <Microscope className="size-3" />
                        ) : (
                          <MessageSquare className="size-3" />
                        )}
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <Textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setPickerIndex(0)
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={onKeyDown}
            placeholder={
              deepResearch
                ? "Describe the incident, Investigate will run a full multi-step investigation."
                : "Ask about your logs, or type / for commands…"
            }
            className="min-h-[80px] max-h-[280px] resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 p-4 pb-14"
            disabled={disabled}
            autoFocus
          />
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
            <DeepResearchToggle on={deepResearch} onChange={onDeepResearchChange} />
            <Button
              size="sm"
              onClick={submit}
              disabled={disabled || !text.trim()}
              className="rounded-full"
            >
              {busy ? (
                <Spinner size="sm" label="…" />
              ) : (
                <>
                  <Send className="h-3.5 w-3.5 mr-1.5" />
                  Send
                </>
              )}
            </Button>
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          ⌘/Ctrl + Enter to send · Type / for commands
        </p>
      </div>
    </div>
  )
}
