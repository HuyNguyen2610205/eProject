import { useCallback, useRef } from 'react'

export interface DonationIntentSignatureInput {
  causeId: number | string
  amount: number
  donorName: string
  donorEmail: string
  donorPhone?: string
  notes?: string
  paymentMethod: string
  cardLastFour: string
  simulateFailure?: boolean
}

interface StoredIdempotencyEntry {
  key: string
  signatureHash: string
}

const STORAGE_PREFIX = 'giveaid.donation.idempotency.v2.'

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message)
  const bitLen = bytes.length * 8
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64
  const padded = new Uint8Array(paddedLen)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false)
  view.setUint32(paddedLen - 4, bitLen >>> 0, false)

  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ])
  const w = new Uint32Array(64)

  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n))

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false)
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }

    let [a, b, c, d, e, f, g, hh] = h
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const temp1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (S0 + maj) >>> 0

      hh = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }

    h[0] = (h[0] + a) >>> 0
    h[1] = (h[1] + b) >>> 0
    h[2] = (h[2] + c) >>> 0
    h[3] = (h[3] + d) >>> 0
    h[4] = (h[4] + e) >>> 0
    h[5] = (h[5] + f) >>> 0
    h[6] = (h[6] + g) >>> 0
    h[7] = (h[7] + hh) >>> 0
  }

  return Array.from(h, (word) => word.toString(16).padStart(8, '0')).join('')
}

function createUuid(): string {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID()
    }
    if (typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16)
      crypto.getRandomValues(bytes)
      bytes[6] = (bytes[6] & 0x0f) | 0x40
      bytes[8] = (bytes[8] & 0x3f) | 0x80
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    }
  }

  throw new Error('Trình duyệt không hỗ trợ Web Crypto API để khởi tạo khóa idempotency an toàn.')
}

export function buildDonationIntentSignature(input: DonationIntentSignatureInput): string {
  // Đồng bộ thứ tự & chuẩn hóa v2 với Backend DonationFingerprintHelper (không đưa full PAN hoặc CVV)
  return [
    'v2',
    String(Number(input.causeId)),
    Number(input.amount).toFixed(2),
    input.donorName.trim(),
    input.donorEmail.trim().toLowerCase(),
    (input.donorPhone ?? '').trim(),
    (input.notes ?? '').trim(),
    input.paymentMethod.trim().toLowerCase(),
    input.cardLastFour.trim(),
    input.simulateFailure ? '1' : '0',
  ].join('|')
}

function readStoredEntry(storageKey: string): StoredIdempotencyEntry | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return null
    }
    const raw = window.sessionStorage.getItem(storageKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredIdempotencyEntry>
    if (
      typeof parsed?.key === 'string' &&
      parsed.key.length >= 16 &&
      typeof parsed?.signatureHash === 'string' &&
      parsed.signatureHash.length === 64
    ) {
      return { key: parsed.key, signatureHash: parsed.signatureHash }
    }
  } catch {
    // Ignore storage access/parse errors
  }
  return null
}

function writeStoredEntry(storageKey: string, entry: StoredIdempotencyEntry): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(storageKey, JSON.stringify(entry))
    }
  } catch {
    // Ignore quota/sandbox storage errors
  }
}

function clearStoredEntry(storageKey: string): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(storageKey)
    }
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Lưu khóa idempotency và mã băm SHA-256 ý định giao dịch vào sessionStorage (không lưu PII, PAN, CVV hoặc expiry)
 * để khôi phục an toàn qua reload/retry cho cùng giao dịch và reset khi thay đổi trường dữ liệu.
 */
export function useDonationIdempotencyKey(storageScope = 'default') {
  const storageKey = `${STORAGE_PREFIX}${storageScope}`
  const entryRef = useRef<StoredIdempotencyEntry | null>(null)

  const getOrCreateKey = useCallback(
    (input: DonationIntentSignatureInput): string => {
      const signatureHash = sha256Hex(buildDonationIntentSignature(input))
      const current = entryRef.current ?? readStoredEntry(storageKey)
      if (current && current.signatureHash === signatureHash) {
        entryRef.current = current
        return current.key
      }

      const nextEntry: StoredIdempotencyEntry = {
        key: createUuid(),
        signatureHash,
      }
      entryRef.current = nextEntry
      writeStoredEntry(storageKey, nextEntry)
      return nextEntry.key
    },
    [storageKey]
  )

  const resetKey = useCallback(() => {
    entryRef.current = null
    clearStoredEntry(storageKey)
  }, [storageKey])

  return { getOrCreateKey, resetKey }
}
