export function normalizeCardDigits(cardNumber: string): string {
  return cardNumber.trim().replace(/[\s-]/g, '')
}

export function isValidLuhn(cardNumber: string): boolean {
  const digits = normalizeCardDigits(cardNumber)
  if (!/^[0-9]{16}$/.test(digits)) {
    return false
  }

  let sum = 0
  let doubleDigit = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48
    if (doubleDigit) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
    doubleDigit = !doubleDigit
  }

  return sum % 10 === 0
}

export function isValidExpiryDate(expiryDate: string, now: Date = new Date()): boolean {
  const match = /^(0[1-9]|1[0-2])\/?([0-9]{2})$/.exec(expiryDate.trim())
  if (!match) return false

  const month = parseInt(match[1], 10)
  const year = 2000 + parseInt(match[2], 10)
  // Date.UTC uses zero-based months, so the input month selects the next month.
  const nextMonthStartUtc = Date.UTC(year, month, 1)

  return now.getTime() < nextMonthStartUtc
}

export function isValidCvv(cvv: string): boolean {
  return /^[0-9]{3,4}$/.test(cvv.trim())
}
