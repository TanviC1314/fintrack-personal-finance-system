import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RecentTransactions } from './RecentTransactions'

const account = { id: 'a1', name: 'Current', type: 'CURRENT' as const, currency: 'EUR', openingBalance: 0, currentBalance: 100, status: 'ACTIVE' as const, createdAt: '2025-01-01T00:00:00Z' }

const base = { accountId: 'a1', categoryId: null, reversedAt: null, createdAt: '', updatedAt: '' }

describe('RecentTransactions', () => {
  it('shows an empty state when there are no transactions', () => {
    render(<RecentTransactions transactions={[]} accounts={[account]} currency="EUR" />)
    expect(screen.getByText('No transactions yet')).toBeInTheDocument()
  })

  it('shows a category chip when the transaction has both a description and a category', () => {
    const t = { ...base, id: 't1', type: 'EXPENSE' as const, amount: 12.5, description: 'Lunch', categoryId: 'c1', categoryName: 'Food', transactionDate: '2025-03-05' }
    render(<RecentTransactions transactions={[t]} accounts={[account]} currency="EUR" />)

    expect(screen.getByText('Lunch')).toBeInTheDocument()
    expect(screen.getByText('Food')).toBeInTheDocument()
  })

  it('shows a "No category" chip when the transaction has a description but no category', () => {
    const t = { ...base, id: 't1', type: 'EXPENSE' as const, amount: 5, description: 'Mystery expense', categoryName: null, transactionDate: '2025-03-05' }
    render(<RecentTransactions transactions={[t]} accounts={[account]} currency="EUR" />)

    expect(screen.getByText('No category')).toBeInTheDocument()
  })
})
