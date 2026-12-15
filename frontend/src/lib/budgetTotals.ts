import type { Budget } from '../api/types'

export interface BudgetTotals {
  /** How many budgets were counted. */
  count: number
  /** How many of them are already over their amount. */
  overCount: number
  budgeted: number
  spent: number
  /** Negative once more has been spent than was budgeted. */
  remaining: number
  /** Spent as a whole percentage of the budgeted total; may be above 100. */
  percent: number
}

/** Money arrives as JSON numbers with at most two decimals, so cents are exact and the sum cannot drift. */
function toCents(amount: number): number {
  return Math.round(amount * 100)
}

/**
 * Adds up one month's budgets for a single currency. Budgets in other currencies are left out rather
 * than mixed in, and a month with no budget in that currency gives null so the caller can say so.
 * Every sum is made in whole cents and converted back once, so no rounding drift can appear.
 */
export function budgetTotals(budgets: Budget[], currency: string | null | undefined): BudgetTotals | null {
  const wanted = currency ?? budgets[0]?.currency
  const counted = budgets.filter((b) => b.currency === wanted)
  if (counted.length === 0) return null

  const budgetedCents = counted.reduce((total, b) => total + toCents(b.amount), 0)
  const spentCents = counted.reduce((total, b) => total + toCents(b.spent), 0)

  return {
    count: counted.length,
    overCount: counted.filter((b) => b.exceeded).length,
    budgeted: budgetedCents / 100,
    spent: spentCents / 100,
    remaining: (budgetedCents - spentCents) / 100,
    percent: budgetedCents === 0 ? 0 : Math.round((spentCents / budgetedCents) * 100),
  }
}
