import { useCallback, useRef } from 'react'

export interface DonationIntentSignatureInput {
  causeId: number | string
  amount: number
  donorEmail: string
  paymentMethod: string
  cardLastFour: string
}

function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `don-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function buildDonationIntentSignature(input: DonationIntentSignatureInput): string {
  // Chỉ giữ thông tin nghiệp vụ không nhạy cảm (tuyệt đối không lưu full số thẻ hoặc CVV)
  return [
    String(input.causeId),
    Number(input.amount).toFixed(2),
    input.donorEmail.trim().toLowerCase(),
    input.paymentMethod.trim().toLowerCase(),
    input.cardLastFour.trim(),
  ].join('|')
}

/**
 * Giữ nguyên IdempotencyKey qua các lần retry do lỗi mạng / timeout / 5xx
 * cho cùng một ý định giao dịch, và chỉ cấp key mới khi đổi thông tin
 * giao dịch, hoàn tất kết thúc hoặc hủy bỏ giao dịch.
 */
export function useDonationIdempotencyKey() {
  const entryRef = useRef<{ signature: string; key: string } | null>(null)

  const getOrCreateKey = useCallback((input: DonationIntentSignatureInput): string => {
    const signature = buildDonationIntentSignature(input)
    if (entryRef.current && entryRef.current.signature === signature) {
      return entryRef.current.key
    }

    const nextKey = createUuid()
    entryRef.current = { signature, key: nextKey }
    return nextKey
  }, [])

  const resetKey = useCallback(() => {
    entryRef.current = null
  }, [])

  return { getOrCreateKey, resetKey }
}
