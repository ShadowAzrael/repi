"use client"

import { useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Badge } from "@/components/ui/badge"
import { ChevronDown, ChevronRight, Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import { levelTone, normalizeLevel } from "@/lib/log-levels"

import type { TimelineEntry } from "@/lib/types"
export type { TimelineEntry }

function formatTs(iso: string): string {
  if (!iso) return ""
  return iso.includes("T") ? iso.split("T")[1].slice(0, 8) : iso
}

const CAP = 5
const EASE = [0.4, 0, 0.2, 1] as const

// Optional controlled `open` so a parent (e.g. a quick-action button on the
// assistant turn) can force the panel open. Falls back to uncontrolled
// internal state when omitted.
export function Timeline({
  entries,
  open: openProp,
  onOpenChange,
}: {
  entries: TimelineEntry[]
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [openUncontrolled, setOpenUncontrolled] = useState(false)
  const open = openProp ?? openUncontrolled
  const setOpen = (v: boolean) => {
    if (onOpenChange) onOpenChange(v)
    else setOpenUncontrolled(v)
  }
  // Only the first few are shown by default; the rest expand on demand.
  const [showAll, setShowAll] = useState(false)

  if (!entries || entries.length === 0) return null

  const remaining = entries.length - CAP

  const renderEntry = (e: TimelineEntry, i: number) => (
    <div key={i} className="flex items-start gap-3">
      <div className="font-mono text-[11px] text-muted-foreground pt-0.5 w-20 shrink-0 tabular-nums">
        <div title={e.first_ts}>{formatTs(e.first_ts)}</div>
        {e.last_ts !== e.first_ts && (
          <div className="text-muted-foreground/70" title={e.last_ts}>
            →{formatTs(e.last_ts)}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {e.service && (
            <Badge variant="outline" className="text-[11px] px-1.5 py-0">
              {e.service}
            </Badge>
          )}
          {e.level && (
            <Badge variant="outline" className={cn("text-[11px] px-1.5 py-0", levelTone(e.level))}>
              {normalizeLevel(e.level)}
            </Badge>
          )}
          {e.repeat_count > 1 && (
            <Badge variant="secondary" className="text-[11px] px-1.5 py-0 font-mono">
              ×{e.repeat_count}
            </Badge>
          )}
        </div>
        <code className="block text-[13px] text-foreground/90 break-all leading-snug" title={e.signature}>
          {e.signature}
        </code>
      </div>
    </div>
  )

  return (
    <div className="rounded-lg border border-border/60 bg-muted/30 text-sm">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 w-full px-3 py-2 hover:bg-muted/50 transition-colors"
      >
        {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        <Clock className="size-3.5 text-muted-foreground" />
        <span className="font-medium">Timeline ({entries.length})</span>
        <span className="text-muted-foreground ml-auto">
          chronological view of retrieved events
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="px-3 py-2.5 space-y-2.5">
              {entries.slice(0, CAP).map(renderEntry)}
              <AnimatePresence initial={false}>
                {showAll && remaining > 0 && (
                  <motion.div
                    key="more"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: EASE }}
                    className="overflow-hidden space-y-2.5"
                  >
                    {entries.slice(CAP).map((e, i) => renderEntry(e, i + CAP))}
                  </motion.div>
                )}
              </AnimatePresence>
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="text-xs font-medium text-primary hover:underline pl-[5.75rem]"
                >
                  {showAll ? "Show less" : `Show ${remaining} more`}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
