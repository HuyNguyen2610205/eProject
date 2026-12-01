/**
 * Resolve Mailpit Web UI URL (Development/Testing only).
 * In production builds, only enabled if VITE_MAILPIT_URL is explicitly configured.
 */
export function getMailpitUrl(): string | null {
  const configured = (import.meta.env.VITE_MAILPIT_URL as string | undefined)?.trim()
  const raw = configured || (import.meta.env.DEV ? 'http://localhost:8025' : '')
  if (!raw) return null

  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/$/, '')
    }
  } catch {
    return null
  }
  return null
}
