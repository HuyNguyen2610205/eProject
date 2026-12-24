import { useEffect } from 'react'

/**
 * Thiết lập thẻ <meta name="referrer" content="no-referrer" /> khi component mount
 * để tránh rò rỉ token trên URL qua header Referer sang các tài nguyên bên ngoài.
 */
export function useNoReferrerMeta() {
  useEffect(() => {
    const existing = document.querySelector('meta[name="referrer"]')
    const prevContent = existing?.getAttribute('content') ?? null
    const meta = existing || document.createElement('meta')
    meta.setAttribute('name', 'referrer')
    meta.setAttribute('content', 'no-referrer')
    if (!existing) {
      document.head.appendChild(meta)
    }

    return () => {
      if (existing) {
        if (prevContent !== null) {
          existing.setAttribute('content', prevContent)
        } else {
          existing.remove()
        }
      } else {
        meta.remove()
      }
    }
  }, [])
}
