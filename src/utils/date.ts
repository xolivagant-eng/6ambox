import type { ISODate } from '@/types'

const pad = (n: number) => String(n).padStart(2, '0')

export const toISODate = (d: Date): ISODate => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = (): ISODate => toISODate(new Date())
export const parseISODate = (s: ISODate): Date => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}
export const addDays = (s: ISODate, days: number): ISODate => {
  const d = parseISODate(s)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}
export const daysBetween = (from: ISODate, to: ISODate): number =>
  Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / 86_400_000)
export const daysUntil = (s?: ISODate): number | undefined => (s ? daysBetween(today(), s) : undefined)

/** Monday of the week containing `s`. */
export const weekStartOf = (s: ISODate): ISODate => {
  const d = parseISODate(s)
  const dow = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - dow)
  return toISODate(d)
}
export const monthKey = (s: ISODate) => s.slice(0, 7)
/** 0 = Monday … 6 = Sunday */
export const dayIndex = (s: ISODate) => (parseISODate(s).getDay() + 6) % 7

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const DAY_JP = ['月', '火', '水', '木', '金', '土', '日']

export const fmtDate = (s: ISODate, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  parseISODate(s).toLocaleDateString(undefined, opts)
export const fmtLongDate = (s: ISODate) =>
  parseISODate(s).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

export const expiryLabel = (s?: ISODate): { text: string; tone: 'expired' | 'urgent' | 'soon' | 'ok' | 'none' } => {
  const d = daysUntil(s)
  if (d === undefined) return { text: 'No date', tone: 'none' }
  if (d < 0) return { text: `Expired ${-d}d ago`, tone: 'expired' }
  if (d === 0) return { text: 'Use today', tone: 'urgent' }
  if (d === 1) return { text: 'Tomorrow', tone: 'urgent' }
  if (d <= 3) return { text: `${d} days`, tone: 'soon' }
  if (d <= 7) return { text: `${d} days`, tone: 'ok' }
  return { text: fmtDate(s!), tone: 'ok' }
}
