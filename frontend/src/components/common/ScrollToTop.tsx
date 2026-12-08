import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * ScrollToTop tự động cuộn lên đầu trang khi chuyển tuyến đường
 * Nếu URL có chứa mã neo (#causes, #transparency, #about...), sẽ cuộn mượt mà đến phần tử đó
 * có tính toán bù trừ thanh điều hướng dính cố định (sticky navbar).
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const timer = setTimeout(() => {
        const id = hash.replace('#', '')
        const element = document.getElementById(id)
        if (element) {
          const yOffset = -85 // Bù trừ 85px cho sticky header
          const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset
          window.scrollTo({ top: y, behavior: 'smooth' })
        }
      }, 120)
      return () => clearTimeout(timer)
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }
  }, [pathname, hash])

  return null
}
