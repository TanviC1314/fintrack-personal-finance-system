import { describe, expect, it } from 'vitest'
import type { Budget } from '../api/types'
import { budgetImpact } from './budgetImpact'

function budget(overrides: Partial<Budget> = {}): Budget {
  const amount = overrides.amount ?? 300
  const spent = overrides.spent ?? 100
  return {
    id: 'b1',
    categoryId: 'c1',
    categoryName: 'Groceries',
    month: '2025-03',
    currency: 'EUR',
    amount,
    spent,
    remaining: amount - spent,
    utilisationPercent: amount === 0 ? 0 : Math.round((spent / amount) * 100),
    exceeded: spent > amount,
    ...overrides,
  }
}

const entry = { categoryId: 'c1', currency: 'EUR', month: '2025-03', amount: '' }

describe('budgetImpact', () => {
  it('says what is left of the budget before anything is typed', () => {
    const impact = budgetImpact([budget()], entry)

    expect(impact).not.toBeNull()
    expect(impact!.categoryName).toBe('Groceries')
    expect(impact!.amount).toBe(300)
    expect(impact!.remainingBefore).toBe(200)
    expect(impact!.remainingAfter).toBeNull()
  })

  it('takes the typed amount off what is left', () => {
    const impact = budgetImpact([budget()], { ...entry, amount: '25.50' })

    expect(impact!.remainingBefore).toBe(200)
    expect(impact!.remainingAfter).toBe(174.5)
  })

  it('subtracts cents exactly, with no floating-point drift', () => {
    const impact = budgetImpact([budget({ amount: 0.3, spent: 0.1 })], { ...entry, amount: '0.10' })

    expect(impact!.remainingBefore).toBe(0.2)
    expect(impact!.remainingAfter).toBe(0.1)
  })

  it('goes negative once the entry would take the budget past its limit', () => {
    const impact = budgetImpact([budget({ amount: 300, spent: 290 })], { ...entry, amount: '40' })

    expect(impact!.remainingBefore).toBe(10)
    expect(impact!.remainingAfter).toBe(-30)
  })

  it('reports a budget that is already overspent', () => {
    const impact = budgetImpact([budget({ amount: 300, spent: 312 })], entry)

    expect(impact!.remainingBefore).toBe(-12)
  })

  it('ignores an amount that is not a usable money value', () => {
    for (const amount of ['', '  ', 'abc', '12.345', '-5']) {
      expect(budgetImpact([budget()], { ...entry, amount })!.remainingAfter).toBeNull()
    }
  })

  it('counts only the difference when an existing expense is being edited', () => {
    // The budget's spent already includes this transaction's old 20.00.
    const impact = budgetImpact([budget({ spent: 100 })], { ...entry, amount: '25', alreadyCounted: 20 })

    expect(impact!.remainingBefore).toBe(220)
    expect(impact!.remainingAfter).toBe(195)
  })

  it('has nothing to say without a budget for that category, month or currency', () => {
    expect(budgetImpact([], entry)).toBeNull()
    expect(budgetImpact([budget({ categoryId: 'other' })], entry)).toBeNull()
    expect(budgetImpact([budget({ currency: 'USD' })], entry)).toBeNull()
    expect(budgetImpact([budget({ month: '2025-04' })], entry)).toBeNull()
  })

  it('has nothing to say before a category or an account is chosen', () => {
    expect(budgetImpact([budget()], { ...entry, categoryId: '' })).toBeNull()
    expect(budgetImpact([budget()], { ...entry, currency: undefined })).toBeNull()
  })
})
