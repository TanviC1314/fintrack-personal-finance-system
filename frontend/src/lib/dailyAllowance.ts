import { currentMonth, monthRange } from './format'

/**
 * What can still be spent each day, today included, without going over a budget. Worked out in whole
 * cents and rounded down, so spending it every day never exceeds what is left. Returns null for any
 * month but the current one, and when there is not at least a cent a day.
 */
export function dailyAllowance(remaining: number, month: string, now: Date = new Date()): { perDay: number; days: number } | null {
  if (month !== currentMonth(now)) return null
  const days = Number(monthRange(month).to.slice(-2)) - now.getDate() + 1
  const cents = Math.floor(Math.round(remaining * 100) / days)
  return cents > 0 ? { perDay: cents / 100, days } : null
}
