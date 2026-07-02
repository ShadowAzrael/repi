"use client"

import { useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Badge } from "@/components/ui/badge"
import { ChevronDown, ChevronRight, Layers } from "lucide-react"
import { cn } from "@/lib/utils"

import type { Cluster } from "@/lib/types"
export type { Cluster }

function formatRange(first: string | null, last: string | null): string {
  if (!first && !last) return ""
  if (first === last || !last) return formatTs(first)
  if (!first) return formatTs(last)
  return `${formatTs(first)}–${formatTs(last)}`
}

function formatTs(iso: string | null): string {
  if (!iso) return ""
  // Show HH:MM:SS for tight inline display. Full timestamp on hover via title.
  const t = iso.includes("T") ? iso.split("T")[1].slice(0, 8) : iso
  return t
}

const CAP = 3
const EASE = [0.4, 0, 0.2, 1] as const

export function EventClusters({
  clusters,
  open: openProp,
  onOpenChange,
}: {
  clusters: Cluster[]
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [openUncontrolled, setOpenUncontrolled] = useState(false)
  const open = openProp ?? openUncontrolled
  const setOpen = (v: boolean) => {
    if (onOpenChange) onOpenChange(v)
    else setOpenUncontrolled(v)
  }
  // Only the top few are shown by default; the rest expand on demand.
  const [showAll, setShowAll] = useState(false)

  if (!clusters || clusters.length === 0) return null

  const remaining = clusters.length - CAP

  const renderCluster = (c: Cluster, i: number) => (
    <div key={i} className="px-3 py-2.5 space-y-1.5">
      <div className="flex items-start gap-2">
        <Badge variant="secondary" className="text-[11px] px-1.5 py-0 font-mono shrink-0">
          {c.count}×
        </Badge>
        <code className="text-[13px] text-foreground/90 break-words" title={c.signature}>
          {c.signature}
        </code>
      </div>
      <div className="flex items-center gap-1.5 flex-wrap pl-1 text-[11px] text-muted-foreground">
        {c.services.map((s) => (
          <Badge key={s} variant="outline" className="text-[11px] px-1.5 py-0">
            {s}
          </Badge>
        ))}
        {(c.first_ts || c.last_ts) && (
          <span className={cn("ml-1 font-mono")} title={`${c.first_ts ?? ""} → ${c.last_ts ?? ""}`}>
            {formatRange(c.first_ts, c.last_ts)}
          </span>
        )}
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
        <Layers className="size-3.5 text-muted-foreground" />
        <span className="font-medium">Event clusters ({clusters.length})</span>
        <span className="text-muted-foreground ml-auto">
          across {clusters.length} signature{clusters.length === 1 ? "" : "s"} in retrieved chunks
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
            <div className="divide-y divide-border/40">
              {clusters.slice(0, CAP).map(renderCluster)}
              <AnimatePresence initial={false}>
                {showAll && remaining > 0 && (
                  <motion.div
                    key="more"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: EASE }}
                    className="overflow-hidden divide-y divide-border/40"
                  >
                    {clusters.slice(CAP).map((c, i) => renderCluster(c, i + CAP))}
                  </motion.div>
                )}
              </AnimatePresence>
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="block w-full px-3 py-2 text-left text-xs font-medium text-primary hover:bg-muted/50 transition-colors"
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
