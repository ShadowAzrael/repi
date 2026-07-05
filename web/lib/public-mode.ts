// NEXT_PUBLIC_DEMO_MODE = "1" → read-only demo lock: mutating UI (config +
// watcher forms) is disabled. The NEXT_PUBLIC_ prefix is required so the flag
// reaches client components at build time. Mirror this with the backend's
// DEMO_MODE (.repi/config.json) so the disabled UI matches the actual 403s.
export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "1";
}
