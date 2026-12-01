import axios from 'axios'

/**
 * Extracts positive wait duration in seconds from HTTP `Retry-After` header.
 * Supports both delta-seconds ("45") and HTTP-date values; returns `null` when unavailable.
 */
export function extractRetryAfterSeconds(error: unknown): number | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 429) {
    return null
  }

  const headers = error.response.headers as Record<string, unknown> | undefined
  if (!headers) {
    return null
  }

  const rawHeader = headers['retry-after'] ?? headers['Retry-After']
  if (rawHeader == null) {
    return null
  }

  const rawValue = Array.isArray(rawHeader) ? String(rawHeader[0] ?? '') : String(rawHeader)
  const trimmed = rawValue.trim()
  if (!trimmed) {
    return null
  }

  if (/^\d+$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10)
    return parsed > 0 ? parsed : 1
  }

  const targetTimestamp = Date.parse(trimmed)
  if (!Number.isNaN(targetTimestamp)) {
    const diffSeconds = Math.ceil((targetTimestamp - Date.now()) / 1000)
    return diffSeconds > 0 ? diffSeconds : 1
  }

  return null
}

/**
 * Builds a user-friendly localized error message for HTTP 429 Too Many Requests responses.
 */
export function getRateLimitErrorMessage(error: unknown, isVi: boolean): string | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 429) {
    return null
  }

  const retryAfterSeconds = extractRetryAfterSeconds(error)
  if (retryAfterSeconds !== null) {
    return isVi
      ? `Bạn đã gửi yêu cầu quá nhanh. Vui lòng thử lại sau ${retryAfterSeconds} giây.`
      : `Too many requests. Please try again in ${retryAfterSeconds} seconds.`
  }

  return isVi
    ? 'Bạn đã gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.'
    : 'Too many requests. Please try again in a few moments.'
}
