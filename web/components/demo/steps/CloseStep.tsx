"use client"

import type { ComponentType } from "react"
import { Button } from "@/components/ui/button"
import { Globe, RotateCw } from "lucide-react"

function Github({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
    </svg>
  )
}

function Linkedin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  )
}

function XTwitter({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

function DevTo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M7.42 10.05c-.18-.16-.46-.23-.84-.23H6.1v4.34h.48c.38 0 .66-.08.84-.23.18-.16.27-.44.27-.83v-2.22c0-.4-.09-.67-.27-.83zM24 4v16H0V4h24zM8.56 12.42c0-.94-.28-1.66-.83-2.15-.55-.5-1.4-.75-2.55-.75H4.1v6.96h1.08c1.15 0 2-.25 2.55-.75.55-.5.83-1.22.83-2.16v-1.15zm4.98-1.9v-1.02H9.99v6.96h3.55v-1.02h-2.35v-1.98h2.1v-1.02h-2.1v-1.92h2.35zm5.46-1.02h-1.28l-1.24 4.76-1.25-4.76h-1.28l1.87 6.96h1.31z" />
    </svg>
  )
}

function Medium({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M13.54 12a6.8 6.8 0 0 1-6.77 6.82A6.8 6.8 0 0 1 0 12a6.8 6.8 0 0 1 6.77-6.82A6.8 6.8 0 0 1 13.54 12zM20.96 12c0 3.54-1.51 6.42-3.38 6.42-1.87 0-3.39-2.88-3.39-6.42s1.52-6.42 3.39-6.42 3.38 2.88 3.38 6.42M24 12c0 3.17-.53 5.75-1.19 5.75-.66 0-1.19-2.58-1.19-5.75s.53-5.75 1.19-5.75C23.47 6.25 24 8.83 24 12z" />
    </svg>
  )
}

interface CloseStepProps {
  onRestart: () => void
}

const SOCIALS: { href: string; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { href: "https://github.com/VarunGitGood", label: "GitHub", icon: Github },
  { href: "https://vrun.vercel.app/", label: "Blog", icon: Globe },
  { href: "https://www.linkedin.com/in/varun-singh-018242224/", label: "LinkedIn", icon: Linkedin },
  { href: "https://x.com/home", label: "Twitter", icon: XTwitter },
  { href: "https://dev.to/varun7singh", label: "Dev.to", icon: DevTo },
  { href: "https://medium.com/@varun7singh10", label: "Medium", icon: Medium },
]

export function CloseStep({ onRestart }: CloseStepProps) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Built by Varun Singh</h2>
        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
          repi is an autonomous incident investigation engine for distributed systems that
          performs cross-service log search and AI-driven root-cause analysis. It was built to
          demonstrate how production AI systems should be engineered: deterministic workflows,
          predictable cost and latency, comprehensive observability, and a complete audit trail
          of every decision the agent makes.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {SOCIALS.map(({ href, label, icon: Icon }) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-col items-center gap-1.5 rounded-lg border bg-background/60 px-3 py-3 text-xs hover:bg-muted/50 transition-colors"
          >
            <Icon className="size-4" />
            {label}
          </a>
        ))}
      </div>

      <div className="flex items-center gap-2 pt-2">
        <Button variant="outline" size="sm" onClick={onRestart}>
          <RotateCw className="size-3.5" /> Restart demo
        </Button>
      </div>
    </div>
  )
}
