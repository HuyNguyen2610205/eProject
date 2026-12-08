import { useEffect } from 'react'

/**
 * useModalDismiss — hành vi chuẩn cho mọi modal trong ứng dụng:
 * - Đóng modal khi người dùng nhấn phím Escape
 * - Khóa cuộn nền (body) khi modal đang mở, mở lại khi đóng
 *
 * @param active modal có đang mở hay không
 * @param onClose hàm đóng modal
 */
export function useModalDismiss(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [active, onClose])
}
