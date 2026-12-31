import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../components/ui/Toast'
import TransactionsPage from './TransactionsPage'

const account = { id: 'a1', name: 'Current', type: 'CURRENT', currency: 'EUR', openingBalance: 0, currentBalance: 100, status: 'ACTIVE', createdAt: '2025-01-01T00:00:00Z' }
const base = { accountId: 'a1', categoryId: null, categoryName: null, description: null, reversedAt: null, createdAt: '', updatedAt: '' }

const rows = [
  { ...base, id: 't1', type: 'EXPENSE', amount: 12.5, description: 'Lunch', categoryName: 'Food', transactionDate: '2025-03-05' },
  { ...base, id: 't2', type: 'INCOME', amount: 3000, description: 'Salary', transactionDate: '2025-03-01' },
  { ...base, id: 't3', type: 'TRANSFER_OUT', amount: 500, description: 'Transfer to Savings', transactionDate: '2025-03-02' },
  { ...base, id: 't4', type: 'EXPENSE', amount: 9.99, description: 'Mistake', transactionDate: '2025-03-03', reversedAt: '2025-03-04T10:00:00Z' },
]

const summary = {
  count: 4,
  totals: [{ currency: 'EUR', count: 4, moneyIn: 3000, moneyOut: 522.5, net: 2477.5 }],
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function page(content: unknown[], overrides = {}) {
  return { content, page: 0, size: 20, totalElements: content.length, totalPages: 1, ...overrides }
}

function renderPage(url = '/transactions') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter initialEntries={[url]}>
          <TransactionsPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('TransactionsPage', () => {
  const fetchMock = vi.fn()
  const urls = () => fetchMock.mock.calls.map(([url]) => String(url))
  const listCalls = () => urls().filter((u) => u.startsWith('/api/v1/transactions?') || u === '/api/v1/transactions')
  const summaryCalls = () => urls().filter((u) => u.startsWith('/api/v1/transactions/summary'))

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/accounts')) return json([account])
      if (url.startsWith('/api/v1/categories')) return json([])
      if (url.startsWith('/api/v1/transactions/summary')) return json(summary)
      return json(page(rows))
    })
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('shows signed amounts, marks reversed rows and offers actions only where they are allowed', async () => {
    renderPage()

    expect(await screen.findByText('Lunch')).toBeInTheDocument()
    expect(screen.getByText('-€12.50')).toBeInTheDocument()
    expect(screen.getByText('+€3,000.00')).toBeInTheDocument()
    expect(screen.getByText('Reversed')).toBeInTheDocument()

    const lunchRow = screen.getByText('Lunch').closest('tr')!
    expect(within(lunchRow).getByRole('button', { name: /Edit transaction/ })).toBeInTheDocument()
    const transferRow = screen.getByText('Transfer to Savings').closest('tr')!
    expect(within(transferRow).queryByRole('button')).toBeNull()
    const reversedRow = screen.getByText('Mistake').closest('tr')!
    expect(within(reversedRow).queryByRole('button')).toBeNull()
  })

  it('focuses the description search when the user presses /', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Lunch')

    await user.keyboard('/')

    expect(screen.getByRole('searchbox', { name: 'Search description' })).toHaveFocus()
  })

  it('sends the filters from the address bar to the API', async () => {
    renderPage('/transactions?type=EXPENSE&from=2025-03-01&to=2025-03-31&page=2&sort=amount,asc')

    await screen.findByText('Lunch')

    const url = new URL(listCalls()[0], 'http://localhost')
    expect(url.searchParams.get('type')).toBe('EXPENSE')
    expect(url.searchParams.get('from')).toBe('2025-03-01')
    expect(url.searchParams.get('to')).toBe('2025-03-31')
    expect(url.searchParams.get('page')).toBe('2')
    expect(url.searchParams.get('size')).toBe('20')
    expect(url.searchParams.get('sort')).toBe('amount,asc')
  })

  it('filters to a whole month with one click and removes it with a second', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2025, 2, 15))
    try {
      renderPage()
      await screen.findByText('Lunch')
      const lastParams = () => new URL(listCalls().at(-1)!, 'http://localhost').searchParams
      const button = () => screen.getByRole('button', { name: 'Last month' })

      await userEvent.click(button())
      await waitFor(() => expect(lastParams().get('from')).toBe('2025-02-01'))
      expect(lastParams().get('to')).toBe('2025-02-28')
      expect(button()).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('button', { name: 'This month' })).toHaveAttribute('aria-pressed', 'false')

      await userEvent.click(button())
      await waitFor(() => expect(button()).toHaveAttribute('aria-pressed', 'false'))
      expect(screen.getByLabelText('From')).toHaveValue('')
      expect(screen.getByLabelText('To')).toHaveValue('')
    } finally {
      vi.useRealTimers()
    }
  })

  it('filters to the current week with one click and removes it with a second', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // 2025-03-05 is a Wednesday; Mon=03, Sun=09
    vi.setSystemTime(new Date(2025, 2, 5))
    try {
      renderPage()
      await screen.findByText('Lunch')
      const lastParams = () => new URL(listCalls().at(-1)!, 'http://localhost').searchParams
      const button = () => screen.getByRole('button', { name: 'This week' })

      await userEvent.click(button())
      await waitFor(() => expect(lastParams().get('from')).toBe('2025-03-03'))
      expect(lastParams().get('to')).toBe('2025-03-09')
      expect(button()).toHaveAttribute('aria-pressed', 'true')

      await userEvent.click(button())
      await waitFor(() => expect(button()).toHaveAttribute('aria-pressed', 'false'))
      expect(screen.getByLabelText('From')).toHaveValue('')
    } finally {
      vi.useRealTimers()
    }
  })

  it('requests a new list when a filter changes and offers to clear it', async () => {
    renderPage()
    await screen.findByText('Lunch')

    await userEvent.selectOptions(screen.getByLabelText('Type'), 'INCOME')

    await screen.findByRole('button', { name: 'Clear filters' })
    const last = new URL(listCalls().at(-1)!, 'http://localhost')
    expect(last.searchParams.get('type')).toBe('INCOME')
    expect(last.searchParams.get('page')).toBe('0')
  })

  it('searches the description after a short pause and sends it as q', async () => {
    renderPage()
    await screen.findByText('Lunch')

    await userEvent.type(screen.getByLabelText('Search description'), 'coffee')

    await screen.findByRole('button', { name: 'Clear filters' })
    const last = new URL(listCalls().at(-1)!, 'http://localhost')
    expect(last.searchParams.get('q')).toBe('coffee')
    expect(last.searchParams.get('page')).toBe('0')
    // typing six letters must not fire six requests
    expect(listCalls().filter((u) => u.includes('q='))).toHaveLength(1)
  })

  it('reads the search text from the address bar and clears it with Clear filters', async () => {
    renderPage('/transactions?q=lunch')
    await screen.findByText('Lunch')

    expect(screen.getByLabelText('Search description')).toHaveValue('lunch')
    expect(new URL(listCalls()[0], 'http://localhost').searchParams.get('q')).toBe('lunch')

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))

    await waitFor(() => expect(screen.getByLabelText('Search description')).toHaveValue(''))
    expect(new URL(listCalls().at(-1)!, 'http://localhost').searchParams.get('q')).toBeNull()
  })

  it('sends the amount bounds from the address bar to both the list and the totals', async () => {
    renderPage('/transactions?minAmount=10.00&maxAmount=99.99')

    await screen.findByText('Lunch')

    expect(screen.getByLabelText('Smallest amount')).toHaveValue(10)
    expect(screen.getByLabelText('Largest amount')).toHaveValue(99.99)
    const list = new URL(listCalls()[0], 'http://localhost')
    expect(list.searchParams.get('minAmount')).toBe('10.00')
    expect(list.searchParams.get('maxAmount')).toBe('99.99')
    const totals = new URL(summaryCalls()[0], 'http://localhost')
    expect(totals.searchParams.get('minAmount')).toBe('10.00')
    expect(totals.searchParams.get('maxAmount')).toBe('99.99')
  })

  it('asks for a new list when an amount bound is typed, from the first page', async () => {
    renderPage()
    await screen.findByText('Lunch')

    await userEvent.type(screen.getByLabelText('Smallest amount'), '25')

    await waitFor(() => expect(new URL(listCalls().at(-1)!, 'http://localhost').searchParams.get('minAmount')).toBe('25'))
    expect(new URL(listCalls().at(-1)!, 'http://localhost').searchParams.get('page')).toBe('0')
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument()
  })

  it('warns when the smallest amount is above the largest', async () => {
    renderPage('/transactions?minAmount=100&maxAmount=50')

    expect(await screen.findByText('Nothing can match: the smallest amount is above the largest.')).toBeInTheDocument()
  })

  it('does not warn about a range that can match', async () => {
    renderPage('/transactions?minAmount=50&maxAmount=100')

    await screen.findByText('Lunch')

    expect(screen.queryByText(/Nothing can match/)).not.toBeInTheDocument()
  })

  it('reports totals and lets the user move between pages', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/accounts')) return json([account])
      if (url.startsWith('/api/v1/categories')) return json([])
      if (url.startsWith('/api/v1/transactions/summary')) return json(summary)
      return json(page(rows, { page: 1, totalElements: 45, totalPages: 3 }))
    })
    renderPage('/transactions?page=1')

    expect(await screen.findByText(/Page 2 of 3 · 45 transactions/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))

    await screen.findByText('Lunch')
    expect(new URL(listCalls().at(-1)!, 'http://localhost').searchParams.get('page')).toBe('2')
  })

  it('shows what the filtered transactions add up to, across every page', async () => {
    renderPage()

    const totals = await screen.findByTestId('transaction-totals')

    expect(within(totals).getByText('€3,000.00')).toBeInTheDocument()
    expect(within(totals).getByText('€522.50')).toBeInTheDocument()
    expect(within(totals).getByText('€2,477.50')).toBeInTheDocument()
  })

  it('asks for the totals with the same filters as the list, without paging or sorting', async () => {
    renderPage('/transactions?type=EXPENSE&from=2025-03-01&to=2025-03-31&page=2&sort=amount,asc')

    await screen.findByText('Lunch')

    const url = new URL(summaryCalls()[0], 'http://localhost')
    expect(url.searchParams.get('type')).toBe('EXPENSE')
    expect(url.searchParams.get('from')).toBe('2025-03-01')
    expect(url.searchParams.get('to')).toBe('2025-03-31')
    expect(url.searchParams.get('page')).toBeNull()
    expect(url.searchParams.get('size')).toBeNull()
    expect(url.searchParams.get('sort')).toBeNull()
  })

  it('keeps each currency apart instead of adding them together', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/accounts')) return json([account])
      if (url.startsWith('/api/v1/categories')) return json([])
      if (url.startsWith('/api/v1/transactions/summary')) {
        return json({
          count: 5,
          totals: [
            { currency: 'EUR', count: 4, moneyIn: 3000, moneyOut: 522.5, net: 2477.5 },
            { currency: 'GBP', count: 1, moneyIn: 0, moneyOut: 40, net: -40 },
          ],
        })
      }
      return json(page(rows))
    })

    renderPage()
    const totals = await screen.findByTestId('transaction-totals')

    expect(within(totals).getByText('EUR')).toBeInTheDocument()
    expect(within(totals).getByText('GBP')).toBeInTheDocument()
    expect(within(totals).getByText('-£40.00')).toBeInTheDocument()
  })

  it('shows no totals bar when nothing matches', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/accounts')) return json([account])
      if (url.startsWith('/api/v1/categories')) return json([])
      if (url.startsWith('/api/v1/transactions/summary')) return json({ count: 0, totals: [] })
      return json(page(rows))
    })

    renderPage()

    await screen.findByText('Lunch')
    expect(screen.queryByTestId('transaction-totals')).not.toBeInTheDocument()
  })

  it('distinguishes "nothing yet" from "nothing matches the filters"', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith('/api/v1/accounts')
        ? json([account])
        : url.startsWith('/api/v1/categories')
          ? json([])
          : url.startsWith('/api/v1/transactions/summary')
            ? json({ count: 0, totals: [] })
            : json(page([])),
    )

    const first = renderPage('/transactions')
    expect(await screen.findByText('No transactions yet')).toBeInTheDocument()
    first.unmount()

    renderPage('/transactions?type=INCOME')
    expect(await screen.findByText('No transactions match these filters')).toBeInTheDocument()
  })

  it('explains a failure and offers a retry', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith('/api/v1/transactions') ? json({ title: 'Internal server error', detail: 'An unexpected error occurred' }, 500) : json([]),
    )

    renderPage()

    expect(await screen.findByText('We could not load this')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('offers a copy link on money in and out, pointing the add form at that transaction', async () => {
    renderPage()
    await screen.findByText('Lunch')

    const lunchRow = screen.getByText('Lunch').closest('tr')!
    expect(within(lunchRow).getByRole('link', { name: /Copy transaction/ })).toHaveAttribute(
      'href',
      '/transactions/new?duplicate=t1',
    )
    const salaryRow = screen.getByText('Salary').closest('tr')!
    expect(within(salaryRow).getByRole('link', { name: /Copy transaction/ })).toHaveAttribute(
      'href',
      '/transactions/new?duplicate=t2',
    )
    // a transfer leg belongs to its transfer, and a reversed entry was undone: neither can be copied
    expect(within(screen.getByText('Transfer to Savings').closest('tr')!).queryByRole('link')).toBeNull()
    expect(within(screen.getByText('Mistake').closest('tr')!).queryByRole('link')).toBeNull()
  })
})
