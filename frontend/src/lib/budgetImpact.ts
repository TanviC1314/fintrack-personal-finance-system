import type { Budget } from '../api/types'
import { MONEY_PATTERN } from './money'

/**
 * What a category's budget looks like beside the entry being written: what is left of it now, and what
 * would be left once this entry counts against it.
 */
export interface BudgetImpact {
  categoryName: string
  currency: string
  /** The limit set for the month. */
  amount: number
  /** What is left before this entry is counted. Negative when the budget is already overspent. */
  remainingBefore: number
  /** What would be left once this entry is counted; null while no usable amount has been typed. */
  remainingAfter: number | null
}

/**
 * Money arrives as JSON numbers with at most two decimals, so cents are exact. Every subtraction here is
 * made in whole cents and converted back once, so nothing drifts the way 0.1 + 0.2 does.
 */
function toCents(amount: number): number {
  return Math.round(amount * 100)
}

export interface BudgetImpactInput {
  /** The category the entry is filed under; '' or a pending new category means there is nothing to look up. */
  categoryId: string
  /** The currency of the account the entry is on: a budget in another currency is a different limit. */
  currency: string | undefined
  /** The month the entry falls in, as yyyy-MM, taken from its date. */
  month: string
  /** The amount as typed. Anything that is not a valid money value leaves remainingAfter null. */
  amount: string
  /**
   * The amount of this entry that the budget's `spent` already includes: the old amount when an existing
   * expense is being edited, so editing 20.00 to 25.00 counts 5.00 more rather than 25.00 twice.
   */
  alreadyCounted?: number
}

/**
 * The budget the entry will count against, or null when the category has none for that month and currency.
 * The figures come from the server's own `spent`, so the line can never disagree with the Budgets page.
 */
export function budgetImpact(budgets: Budget[], input: BudgetImpactInput): BudgetImpact | null {
  if (!input.categoryId || !input.currency) return null
  const budget = budgets.find(
    (b) => b.categoryId === input.categoryId && b.currency === input.currency && b.month === input.month,
  )
  if (!budget) return null

  const countedCents = toCents(budget.spent) - toCents(input.alreadyCounted ?? 0)
  const remainingBeforeCents = toCents(budget.amount) - countedCents
  const typed = input.amount.trim()
  const entryCents = MONEY_PATTERN.test(typed) ? toCents(Number(typed)) : null

  return {
    categoryName: budget.categoryName,
    currency: budget.currency,
    amount: budget.amount,
    remainingBefore: remainingBeforeCents / 100,
    remainingAfter: entryCents === null ? null : (remainingBeforeCents - entryCents) / 100,
  }
}
