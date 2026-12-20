import type { Budget, CategorySpending } from '../api/types'

/** A category a month was spent on, with no budget covering it. */
export interface UnbudgetedCategory {
  categoryId: string
  categoryName: string
  /** What the month's spending in this category came to, exactly as the server reported it. */
  amount: number
}

/**
 * Picks out the categories a month's money went on that have no budget for that month, so the Budgets
 * page can offer to set one. The server has already summed each category and sorted them largest first;
 * nothing is added up here.
 *
 * <p>Left out: uncategorised spending, which no budget can cover; anything that came to zero or less;
 * categories that already have a budget for the month; and categories the caller no longer has, which
 * could not be chosen in the new-budget form anyway.
 *
 * @param spending      the month's spending by category, from GET /api/v1/dashboard/categories
 * @param budgets       the budgets already set for the same month
 * @param knownCategoryIds the caller's current categories
 * @param limit         at most this many, keeping the largest
 */
export function unbudgetedCategories(
  spending: CategorySpending[],
  budgets: Budget[],
  knownCategoryIds: Iterable<string>,
  limit = 5,
): UnbudgetedCategory[] {
  const budgeted = new Set(budgets.map((b) => b.categoryId))
  const known = new Set(knownCategoryIds)
  const picked: UnbudgetedCategory[] = []
  for (const entry of spending) {
    if (picked.length === limit) break
    const { categoryId, categoryName, amount } = entry
    if (categoryId == null || amount <= 0) continue
    if (budgeted.has(categoryId) || !known.has(categoryId)) continue
    picked.push({ categoryId, categoryName, amount })
  }
  return picked
}
