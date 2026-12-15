import { describe, expect, it } from 'vitest'
import type { Budget } from '../api/types'
import { budgetTotals } from './budgetTotals'

function budget(amount: number, spent: number, overrides: Partial<Budget> = {}): Budget {
  const remaining = amount - spent
  return {
    id: `b-${amount}-${spent}-${overrides.categoryName ?? ''}`,
    categoryId: 'c1',
    categoryName: 'Food',
    month: '2025-03',
    currency: 'EUR',
    amount,
    spent,
    remaining,
    utilisationPercent: amount === 0 ? 0 : Math.round((spent / amount) * 100),
    exceeded: remaining < 0,
    ...overrides,
  }
}

describe('budgetTotals', () => {
  it('adds up the budgeted and spent amounts of one month', () => {
    const totals = budgetTotals([budget(400, 100), budget(200, 50)], 'EUR')

    expect(totals).toEqual({ count: 2, overCount: 0, budgeted: 600, spent: 150, remaining: 450, percent: 25 })
  })

  it('counts the budgets that are over and reports a negative remainder', () => {
    const totals = budgetTotals([budget(100, 150), budget(100, 120), budget(400, 10)], 'EUR')

    expect(totals?.overCount).toBe(2)
    expect(totals?.spent).toBe(280)
    expect(totals?.remaining).toBe(320)
    expect(budgetTotals([budget(100, 150)], 'EUR')?.remaining).toBe(-50)
    expect(budgetTotals([budget(100, 150)], 'EUR')?.percent).toBe(150)
  })

  it('adds cents exactly, with no floating-point drift', () => {
    // 0.1 + 0.2 is 0.30000000000000004 as plain floating point; the totals must still be exact.
    const totals = budgetTotals([budget(0.1, 0.1), budget(0.2, 0.2)], 'EUR')

    expect(totals?.budgeted).toBe(0.3)
    expect(totals?.spent).toBe(0.3)
    expect(totals?.remaining).toBe(0)

    const many = budgetTotals(Array.from({ length: 10 }, (_, i) => budget(0.07, 0.01, { categoryName: `c${i}` })), 'EUR')
    expect(many?.budgeted).toBe(0.7)
    expect(many?.spent).toBe(0.1)
    expect(many?.remaining).toBe(0.6)
  })

  it('counts only the budgets in the wanted currency', () => {
    const budgets = [budget(400, 100), budget(1000, 900, { currency: 'USD' })]

    expect(budgetTotals(budgets, 'EUR')).toMatchObject({ count: 1, budgeted: 400, spent: 100 })
    expect(budgetTotals(budgets, 'USD')).toMatchObject({ count: 1, budgeted: 1000, spent: 900, overCount: 0 })
  })

  it('falls back to the first budget\'s currency when none is given', () => {
    expect(budgetTotals([budget(1000, 900, { currency: 'USD' }), budget(400, 100)], null)).toMatchObject({
      count: 1,
      budgeted: 1000,
    })
  })

  it('has nothing to report when no budget matches', () => {
    expect(budgetTotals([], 'EUR')).toBeNull()
    expect(budgetTotals([budget(400, 100)], 'GBP')).toBeNull()
  })

  it('does not divide by zero when every budget is zero', () => {
    expect(budgetTotals([budget(0, 0)], 'EUR')).toMatchObject({ percent: 0, remaining: 0 })
  })
})
