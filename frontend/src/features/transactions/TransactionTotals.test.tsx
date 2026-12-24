import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { TransactionSummary } from '../../api/types'
import { TransactionTotals } from './TransactionTotals'

const oneTotalEur: TransactionSummary = {
  count: 12,
  totals: [{ currency: 'EUR', count: 12, moneyIn: 1000, moneyOut: 400, net: 600 }],
}

describe('TransactionTotals', () => {
  it('renders nothing when there are no totals', () => {
    const { container } = render(<TransactionTotals summary={{ count: 0, totals: [] }} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows in, out and net for a single currency', () => {
    render(<TransactionTotals summary={oneTotalEur} />)
    expect(screen.getByText('€1,000.00')).toBeInTheDocument()
    expect(screen.getByText('€400.00')).toBeInTheDocument()
    expect(screen.getByText('€600.00')).toBeInTheDocument()
  })

  it('shows the transaction count when provided', () => {
    render(<TransactionTotals summary={oneTotalEur} count={47} />)
    expect(screen.getByText('47 transactions')).toBeInTheDocument()
  })

  it('uses singular for a count of one', () => {
    render(<TransactionTotals summary={oneTotalEur} count={1} />)
    expect(screen.getByText('1 transaction')).toBeInTheDocument()
  })

  it('hides the count when it is not provided', () => {
    render(<TransactionTotals summary={oneTotalEur} />)
    expect(screen.queryByText(/transaction/)).not.toBeInTheDocument()
  })
})
