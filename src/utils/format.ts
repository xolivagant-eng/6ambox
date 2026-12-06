export const fmtNum = (n: number, digits = 0) =>
  Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: 0 }) : '—'
export const fmtMoney = (n: number, currency = 'USD') => {
  try {
    return n.toLocaleString(undefined, { style: 'currency', currency, maximumFractionDigits: 2 })
  } catch {
    return `${currency} ${n.toFixed(2)}`
  }
}
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ')
export const titleCase = (s: string) => s.replace(/\b\w/g, (m) => m.toUpperCase())
