import type { CategorySpending } from '../api/types'
import { formatMoney, formatMonth } from './format'

/** How a category's spending moved against the month before, for colouring the line. */
export type CategoryTrend = 'up' | 'down' | 'flat' | 'new'

export interface CategoryChange {
  trend: CategoryTrend
  text: string
}

/**
 * One short phrase setting a category against the same category the month before, for the legend on
 * the dashboard's spending card. The figure itself comes from the server, which subtracts two exact
 * decimal sums, so nothing here recomputes money from rounded values.
 *
 * Null when the category is new to this month and the phrase would say nothing a reader needs —
 * the amount beside it is already the whole story.
 */
export function describeCategoryChange(
  entry: CategorySpending,
  currency: string | null,
  previousMonth: string,
): CategoryChange | null {
  const month = formatMonth(previousMonth)
  if (entry.previousAmount === 0) {
    return entry.amount === 0 ? null : { trend: 'new', text: `New since ${month}` }
  }
  if (entry.change === 0) {
    return { trend: 'flat', text: `Same as ${month}` }
  }
  const size = formatMoney(Math.abs(entry.change), currency)
  return entry.change > 0
    ? { trend: 'up', text: `${size} more than ${month}` }
    : { trend: 'down', text: `${size} less than ${month}` }
}
