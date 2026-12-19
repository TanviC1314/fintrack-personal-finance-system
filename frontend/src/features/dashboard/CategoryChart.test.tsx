import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CategorySpending, CategorySpendingReport } from '../../api/types'
import { CategoryChart } from './CategoryChart'

function entry(overrides: Partial<CategorySpending>): CategorySpending {
  return {
    categoryId: 'c1',
    categoryName: 'Food',
    amount: 200,
    percentage: 76.9,
    previousAmount: 40,
    change: 160,
    ...overrides,
  }
}

function report(categories: CategorySpending[]): CategorySpendingReport {
  const totalSpent = categories.reduce((sum, c) => sum + c.amount, 0)
  return { currency: 'EUR', month: '2025-03', previousMonth: '2025-02', totalSpent, categories }
}

describe('CategoryChart', () => {
  it('sets each category against the same category the month before', () => {
    render(
      <CategoryChart
        report={report([
          entry({}),
          entry({ categoryId: 'c2', categoryName: 'Transport', amount: 50, percentage: 19.2, previousAmount: 80, change: -30 }),
          entry({ categoryId: 'c3', categoryName: 'Holiday', amount: 10, percentage: 3.9, previousAmount: 0, change: 10 }),
        ])}
      />,
    )

    expect(screen.getByText('€160.00 more than February 2025')).toBeInTheDocument()
    expect(screen.getByText('€30.00 less than February 2025')).toBeInTheDocument()
    expect(screen.getByText('New since February 2025')).toBeInTheDocument()
  })

  it('still shows each amount and share beside the comparison', () => {
    render(<CategoryChart report={report([entry({})])} />)

    expect(screen.getByText(/€200\.00/)).toBeInTheDocument()
    expect(screen.getByText('(76.9%)')).toBeInTheDocument()
    expect(screen.getByText('Food')).toBeInTheDocument()
  })

  it('says a category cost the same as last month when it did not move', () => {
    render(<CategoryChart report={report([entry({ amount: 40, previousAmount: 40, change: 0 })])} />)

    expect(screen.getByText('Same as February 2025')).toBeInTheDocument()
  })

  it('keeps the empty state when the month has no spending', () => {
    render(<CategoryChart report={report([])} />)

    expect(screen.getByText('No spending this month')).toBeInTheDocument()
    expect(screen.queryByText(/than February 2025/)).not.toBeInTheDocument()
  })
})
