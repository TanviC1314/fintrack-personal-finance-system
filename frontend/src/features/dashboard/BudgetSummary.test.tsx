import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Budget } from '../../api/types'
import { BudgetSummary } from './BudgetSummary'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function budget(categoryName: string, amount: number, spent: number, currency = 'EUR'): Budget {
  const remaining = amount - spent
  return {
    id: `b-${categoryName}`,
    categoryId: `c-${categoryName}`,
    categoryName,
    month: '2025-03',
    currency,
    amount,
    spent,
    remaining,
    utilisationPercent: amount === 0 ? 0 : Math.round((spent / amount) * 100),
    exceeded: remaining < 0,
  }
}

function renderComponent(fetchImpl: (url: string) => Promise<Response>, currency: string | null = 'EUR') {
  const fetchMock = vi.fn((url: string) => fetchImpl(url))
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <BudgetSummary month="2025-03" currency={currency} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return fetchMock
}

describe('BudgetSummary', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('totals the month\'s budgets and shows how much is left', async () => {
    renderComponent(async () => json([budget('Food', 400, 100), budget('Travel', 200, 50)]))

    expect(await screen.findByText('€150.00')).toBeInTheDocument()
    expect(screen.getByText(/of €600\.00 budgeted/)).toBeInTheDocument()
    expect(screen.getByText('25% used · €450.00 left')).toBeInTheDocument()
    expect(screen.getByText('2 budgets')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Budgets used this month' })).toHaveAttribute('aria-valuenow', '25')
  })

  it('says how much is over budget and how many categories are over', async () => {
    renderComponent(async () => json([budget('Food', 100, 160), budget('Travel', 100, 120)]))

    expect(await screen.findByText('140% used · €80.00 over budget')).toBeInTheDocument()
    expect(screen.getByText('2 over')).toBeInTheDocument()
    // The bar never runs past its track, even when the spending does.
    expect(screen.getByRole('progressbar', { name: 'Budgets used this month' })).toHaveAttribute('aria-valuenow', '100')
  })

  it('counts only the budgets in the chosen currency', async () => {
    renderComponent(async () => json([budget('Food', 400, 100), budget('Trip', 1000, 900, 'USD')]))

    expect(await screen.findByText(/of €400\.00 budgeted/)).toBeInTheDocument()
    expect(screen.getByText('1 budget')).toBeInTheDocument()
  })

  it('invites the user to set a budget when the month has none', async () => {
    renderComponent(async () => json([]))

    expect(await screen.findByText('No budgets this month')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to budgets' })).toHaveAttribute('href', '/budgets')
  })

  it('shows an error state and allows a retry', async () => {
    let calls = 0
    renderComponent(async () => {
      calls++
      if (calls === 1) return json({ title: 'Error', detail: 'Something went wrong' }, 500)
      return json([budget('Food', 400, 100)])
    })

    expect(await screen.findByText('We could not load this')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/of €400\.00 budgeted/)).toBeInTheDocument()
  })

  it('asks the API for the month being shown', async () => {
    const fetchMock = renderComponent(async () => json([]))

    await screen.findByText('No budgets this month')

    const url = new URL((fetchMock.mock.calls[0] as unknown as [string])[0], 'http://x')
    expect(url.pathname).toBe('/api/v1/budgets')
    expect(url.searchParams.get('month')).toBe('2025-03')
  })
})
