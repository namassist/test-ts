const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const compactCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const number = new Intl.NumberFormat('en-US')
// Fixed timeZone so server and client render identical strings (no hydration mismatch).
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })

export const fmt = {
  money: (n: number) => currency.format(n),
  compactMoney: (n: number) => compactCurrency.format(n),
  number: (n: number) => number.format(n),
  date: (iso: string) => date.format(new Date(`${iso}T00:00:00Z`)),
  percent: (n: number) => `${Math.round(n * 100)}%`,
}
