import { describe, expect, it } from 'vitest'
import type { Budget, CategorySpending } from '../api/types'
import { unbudgetedCategories } from './unbudgeted'

const spent = (categoryId: string | null, categoryName: string, amount: number): CategorySpending => ({
  categoryId,
  categoryName,
  amount,
  percentage: 0,
  previousAmount: 0,
  change: 0,
})

const budget = (categoryId: string): Budget => ({
  id: `b-${categoryId}`,
  categoryId,
  categoryName: 'whatever',
  month: '2025-03',
  currency: 'EUR',
  amount: 100,
  spent: 0,
  remaining: 100,
  utilisationPercent: 0,
  exceeded: false,
})

describe('unbudgetedCategories', () => {
  it('keeps the spending the month has no budget for, in the order the server sent', () => {
    const result = unbudgetedCategories(
      [spent('c1', 'Groceries', 300), spent('c2', 'Travel', 120), spent('c3', 'Coffee', 40)],
      [budget('c2')],
      ['c1', 'c2', 'c3'],
    )

    expect(result).toEqual([
      { categoryId: 'c1', categoryName: 'Groceries', amount: 300 },
      { categoryId: 'c3', categoryName: 'Coffee', amount: 40 },
    ])
  })

  it('leaves out uncategorised spending, which no budget can cover', () => {
    const result = unbudgetedCategories([spent(null, 'No category', 90), spent('c1', 'Groceries', 10)], [], ['c1'])

    expect(result).toEqual([{ categoryId: 'c1', categoryName: 'Groceries', amount: 10 }])
  })

  it('leaves out a category the caller no longer has, because it could not be chosen in the form', () => {
    const result = unbudgetedCategories([spent('gone', 'Deleted', 50)], [], ['c1'])

    expect(result).toEqual([])
  })

  it('leaves out anything that came to zero or less', () => {
    const result = unbudgetedCategories([spent('c1', 'Refunded', 0), spent('c2', 'Net credit', -5)], [], ['c1', 'c2'])

    expect(result).toEqual([])
  })

  it('returns nothing when every category spent on already has a budget', () => {
    const result = unbudgetedCategories([spent('c1', 'Groceries', 300)], [budget('c1')], ['c1'])

    expect(result).toEqual([])
  })

  it('keeps only the largest few, which the server has already sorted', () => {
    const spending = [1, 2, 3, 4, 5, 6, 7].map((n) => spent(`c${n}`, `Cat ${n}`, 100 - n))
    const ids = spending.map((s) => s.categoryId!)

    const result = unbudgetedCategories(spending, [], ids, 3)

    expect(result.map((r) => r.categoryName)).toEqual(['Cat 1', 'Cat 2', 'Cat 3'])
  })
})
