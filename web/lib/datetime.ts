// Human-friendly date/time formatting.
//
// Backend timestamps are naive-UTC ISO strings with no tz suffix (see
// DateHandler.to_iso in repi/core/dates.py). We interpret them as UTC and
// render in the viewer's local timezone by default — so a demo run on an IST
// machine shows IST, a UTC box shows UTC, etc.
//
// To pin the whole UI to a fixed zone instead of auto-detecting, set
// DISPLAY_TIME_ZONE to an IANA name, e.g. "Asia/Kolkata" or "UTC".
const DISPLAY_TIME_ZONE: string | undefined = undefined

function toDate(iso: string | null | undefined): Date | null {
  if (!iso) return null
  // Treat a missing tz marker as UTC (backend convention).
  const hasTz = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso)
  const d = new Date(hasTz ? iso : `${iso}Z`)
  return Number.isNaN(d.getTime()) ? null : d
}

function withZone(o: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions {
  return DISPLAY_TIME_ZONE ? { ...o, timeZone: DISPLAY_TIME_ZONE } : o
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"]
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

// 24-hour clock: "14:13" or, with seconds, "14:13:30".
export function formatTime(iso: string | null | undefined, withSeconds = false): string {
  const d = toDate(iso)
  if (!d) return ""
  return d.toLocaleTimeString(undefined, withZone({
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" } : {}),
    hour12: false,
  }))
}

// "10th June 2026" — full, human date with an ordinal day.
export function formatDate(iso: string | null | undefined): string {
  const d = toDate(iso)
  if (!d) return ""
  // formatToParts so the ordinal day is computed in the display timezone.
  const parts = new Intl.DateTimeFormat(undefined, withZone({
    day: "numeric",
    month: "long",
    year: "numeric",
  })).formatToParts(d)
  const day = Number(parts.find((p) => p.type === "day")?.value)
  const month = parts.find((p) => p.type === "month")?.value ?? ""
  const year = parts.find((p) => p.type === "year")?.value ?? ""
  if (!day || !month) return ""
  return `${ordinal(day)} ${month} ${year}`
}

// "10 Jun" — compact date for tight columns.
export function formatDateShort(iso: string | null | undefined): string {
  const d = toDate(iso)
  if (!d) return ""
  return d.toLocaleDateString(undefined, withZone({ day: "numeric", month: "short" }))
}

// Stable local calendar-day key for "does this span multiple days?" checks.
export function dateKey(iso: string | null | undefined): string {
  const d = toDate(iso)
  if (!d) return ""
  return d.toLocaleDateString(undefined, withZone({
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }))
}
