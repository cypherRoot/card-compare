const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

export const rupees = (n: number | null | undefined) =>
  n == null ? '—' : `${n < -0.5 ? '−' : ''}₹${inr.format(Math.abs(Math.round(n)))}`

/** ₹2,00,000 -> ₹2L, ₹25,00,000 -> ₹25L, ₹50,000 -> ₹50K */
export function rupeesShort(n: number | null | undefined) {
  if (n == null) return '—'
  if (n >= 1e7) return `₹${trim(n / 1e7)}Cr`
  if (n >= 1e5) return `₹${trim(n / 1e5)}L`
  if (n >= 1e3 && n % 1000 === 0) return `₹${trim(n / 1e3)}K`
  return rupees(n)
}

const trim = (x: number) => (Math.round(x * 10) / 10).toString()

export const pct = (n: number | null | undefined) => (n == null ? '—' : `${trim(n)}%`)

/** "10% back on food delivery at Swiggy app (Food, Instamart) (up to ₹1,500 a month)" -> "Swiggy app (Food, Instamart)" */
export function whereFromSay(say: string): string | null {
  const m = say.match(/ at (.+?)(?: \(up to [^)]*\))?$/)
  return m ? m[1] : null
}

/** First merchant, short: "Swiggy app (Food" -> "Swiggy" */
export function shortMerchant(merchants: string[] | null): string | null {
  if (!merchants || !merchants.length) return null
  return merchants[0].split(/ app| \(|,|—/)[0].trim()
}

/** Shorten long bank card names for small spaces. */
export function shortName(name: string) {
  return name
    .replace(/\s*Credit Card$/i, '')
    .replace(/\s*Bank$/i, '')
    .replace(/\bBANK\b/g, 'Bank')
}
