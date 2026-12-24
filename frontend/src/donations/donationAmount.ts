export function parseDonationAmount(input: string): number | null {
  const value = input.trim()
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(value)) return null
  const amount = Number(value.replace(',', '.'))
  return Number.isFinite(amount) ? amount : null
}
