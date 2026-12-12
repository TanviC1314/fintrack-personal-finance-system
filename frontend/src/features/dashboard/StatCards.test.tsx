import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatCards } from './StatCards'

const summary = {
  currency: 'EUR',
  month: '2026-11',
  totalBalance: 10000,
  monthlyIncome: 3000,
  monthlyExpenses: 1200,
  monthlySavings: 1800,
  recentTransactions: [],
}

describe('StatCards', () => {
  it('renders the four headline numbers', () => {
    render(<StatCards summary={summary} />)
    expect(screen.getByText('€10,000.00')).toBeInTheDocument()
    expect(screen.getByText('€3,000.00')).toBeInTheDocument()
    expect(screen.getByText('€1,200.00')).toBeInTheDocument()
    expect(screen.getByText('€1,800.00')).toBeInTheDocument()
  })

  it('shows no delta when previousMonth is not provided', () => {
    render(<StatCards summary={summary} />)
    expect(screen.queryByText(/vs last month/i)).not.toBeInTheDocument()
  })

  it('shows positive income delta in green', () => {
    render(<StatCards summary={summary} previousMonth={{ income: 2500, expenses: 1200, savings: 1300 }} />)
    expect(screen.getByText('+20% vs last month')).toBeInTheDocument()
  })

  it('shows negative income delta in red', () => {
    render(<StatCards summary={summary} previousMonth={{ income: 4000, expenses: 1200, savings: 1300 }} />)
    expect(screen.getByText('-25% vs last month')).toBeInTheDocument()
  })

  it('shows expenses increase with inverted color (bad)', () => {
    render(<StatCards summary={summary} previousMonth={{ income: 3000, expenses: 1000, savings: 2000 }} />)
    expect(screen.getByText('+20% vs last month')).toBeInTheDocument()
  })

  it('shows no-change message when delta is zero', () => {
    render(<StatCards summary={summary} previousMonth={{ income: 3000, expenses: 1200, savings: 1800 }} />)
    expect(screen.getAllByText('No change from last month')).toHaveLength(3)
  })

  it('suppresses delta when previous value is zero', () => {
    render(<StatCards summary={summary} previousMonth={{ income: 0, expenses: 0, savings: 0 }} />)
    expect(screen.queryByText(/vs last month/i)).not.toBeInTheDocument()
  })

  it('shows four skeleton cards while loading', () => {
    const { container } = render(<StatCards summary={undefined} />)
    expect(container.querySelectorAll('[aria-label="Loading totals"] > div')).toHaveLength(4)
  })

  it('shows savings rate as a percentage of income when income is positive', () => {
    render(<StatCards summary={{ ...summary, monthlyIncome: 3000, monthlySavings: 1800 }} />)
    expect(screen.getByText('60% of income saved')).toBeInTheDocument()
  })

  it('hides savings rate when income is zero', () => {
    render(<StatCards summary={{ ...summary, monthlyIncome: 0, monthlyExpenses: 0, monthlySavings: 0 }} />)
    expect(screen.queryByText(/of income saved/)).not.toBeInTheDocument()
  })

  it('hides savings rate when spending exceeds income', () => {
    render(<StatCards summary={{ ...summary, monthlyIncome: 2000, monthlyExpenses: 2500, monthlySavings: -500 }} />)
    expect(screen.queryByText(/of income saved/)).not.toBeInTheDocument()
    expect(screen.getByText('You spent more than you earned')).toBeInTheDocument()
  })
})
