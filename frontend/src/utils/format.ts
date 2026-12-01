import i18n from '@/i18n'

function getEffectiveLocale(explicitLocale?: string): string {
  if (explicitLocale) return explicitLocale
  const lang = i18n.language || 'vi'
  return lang.startsWith('en') ? 'en-US' : 'vi-VN'
}

/**
 * Định dạng ngày giờ theo chuẩn hiển thị linh hoạt theo ngôn ngữ
 */
export function formatDate(
  dateInput: string | Date | null | undefined,
  locale?: string
): string {
  if (!dateInput) return '—'
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (isNaN(date.getTime())) return '—'

  const targetLocale = getEffectiveLocale(locale)

  return new Intl.DateTimeFormat(targetLocale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/**
 * Định dạng số tiền theo chuẩn quốc tế USD ($)
 * Ký hiệu $ đứng trước, phân cách hàng nghìn bằng dấu phẩy.
 * Tự động ẩn phần lẻ nếu là số nguyên chẵn ($50), hiển thị 2 chữ số thập phân khi có số lẻ ($51.50).
 */
export function formatCurrency(
  amount: number | null | undefined,
  _locale?: string
): string {
  if (amount == null) return '$0'

  const hasDecimals = amount % 1 !== 0

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount)
}

/**
 * Rút gọn chuỗi nếu vượt quá độ dài tối đa
 */
export function truncate(text: string, maxLength = 60): string {
  if (!text || text.length <= maxLength) return text
  return text.slice(0, maxLength) + '...'
}
