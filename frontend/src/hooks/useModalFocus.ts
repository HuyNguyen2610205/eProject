import { useLayoutEffect, useRef } from 'react'

/** Keep keyboard focus inside the active dialog and return it to the opener. */
export function useModalFocus(active: boolean) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!active || !dialog) return
    const opener = document.activeElement
    const controls = () => Array.from(dialog.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, [tabindex]'
    )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length > 0)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented) return
      const items = controls()
      const first = items[0]
      const last = items.at(-1)
      if (!first || !last) return
      if (document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault()
        const target = event.shiftKey ? last : first
        target.focus()
      }
    }
    const containFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialog.contains(event.target)) controls()[0]?.focus()
    }

    controls()[0]?.focus({ preventScroll: true })
    dialog.addEventListener('keydown', onKeyDown)
    document.addEventListener('focusin', containFocus)
    return () => {
      dialog.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('focusin', containFocus)
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [active])

  return ref
}
