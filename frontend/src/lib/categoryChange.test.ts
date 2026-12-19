import { describe, expect, it } from 'vitest'
import { describeCategoryChange } from './categoryChange'
import type { CategorySpending } from '../api/types'

function entry(overrides: Partial<CategorySpending> = {}): CategorySpending {
  return {
    categoryId: 'c1',
    categoryName: 'Food',
    amount: 200,
    percentage: 50,
    previousAmount: 40,
    change: 160,
    ...overrides,
  }
}

describe('describeCategoryChange', () => {
  it('says how much more was spent than the month before', () => {
    expect(describeCategoryChange(entry(), 'EUR', '2025-02')).toEqual({
      trend: 'up',
      text: '€160.00 more than February 2025',
    })
  })

  it('says how much less was spent, without a minus sign', () => {
    expect(describeCategoryChange(entry({ amount: 25, previousAmount: 40, change: -15 }), 'EUR', '2025-02')).toEqual({
      trend: 'down',
      text: '€15.00 less than February 2025',
    })
  })

  it('reports an unchanged category as the same', () => {
    expect(describeCategoryChange(entry({ amount: 40, previousAmount: 40, change: 0 }), 'EUR', '2025-02')).toEqual({
      trend: 'flat',
      text: 'Same as February 2025',
    })
  })

  it('marks a category that was not spent on last month as new', () => {
    expect(describeCategoryChange(entry({ previousAmount: 0, change: 200 }), 'EUR', '2025-02')).toEqual({
      trend: 'new',
      text: 'New since February 2025',
    })
  })

  it('says nothing when neither month has any spending in the category', () => {
    expect(describeCategoryChange(entry({ amount: 0, previousAmount: 0, change: 0 }), 'EUR', '2025-02')).toBeNull()
  })

  it('uses the report currency, falling back when there is none', () => {
    expect(describeCategoryChange(entry(), 'USD', '2025-02')?.text).toBe('US$160.00 more than February 2025')
    expect(describeCategoryChange(entry(), null, '2025-02')?.text).toBe('€160.00 more than February 2025')
  })

  it('names whichever month the report compared against', () => {
    expect(describeCategoryChange(entry(), 'EUR', '2024-12')?.text).toBe('€160.00 more than December 2024')
  })
})
