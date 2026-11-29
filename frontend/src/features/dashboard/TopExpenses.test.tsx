import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TopExpenses } from './TopExpenses'

function page<T>(content: T[]) {
  return { content, page: 0, size: 5, totalElements: content.length, totalPages: content.length ? 1 : 0 }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function renderComponent(fetchImpl: (url: string) => Promise<Response>) {
  const fetchMock = vi.fn((url: string) => fetchImpl(url))
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TopExpenses month="2025-03" currency="EUR" />
    </QueryClientProvider>,
  )
  return fetchMock
}

const expense = (id: string, amount: number, description: string) => ({
  id,
  accountId: 'a1',
  type: 'EXPENSE' as const,
  amount,
  categoryId: 'c1',
  categoryName: 'Food',
  description,
  transactionDate: '2025-03-10',
  reversedAt: null,
  createdAt: '2025-03-10T10:00:00Z',
  updatedAt: '2025-03-10T10:00:00Z',
})

describe('TopExpenses', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('renders a ranked list of up to five expenses', async () => {
    renderComponent(async () =>
      json(page([
        expense('t1', 120, 'Groceries'),
        expense('t2', 85, 'Electricity'),
        expense('t3', 60, 'Gym membership'),
      ])),
    )

    expect(await screen.findByText('Groceries')).toBeInTheDocument()
    expect(screen.getByText('Electricity')).toBeInTheDocument()
    expect(screen.getByText('Gym membership')).toBeInTheDocument()
    expect(screen.getByText('−€120.00')).toBeInTheDocument()
    expect(screen.getByText('−€85.00')).toBeInTheDocument()
  })

  it('shows an empty state when there are no expenses this month', async () => {
    renderComponent(async () => json(page([])))
    expect(await screen.findByText('No expenses this month')).toBeInTheDocument()
  })

  it('shows an error state and allows a retry', async () => {
    let calls = 0
    renderComponent(async () => {
      calls++
      if (calls === 1) return json({ title: 'Error', detail: 'Something went wrong' }, 500)
      return json(page([expense('t1', 50, 'Coffee')]))
    })

    expect(await screen.findByText('We could not load this')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Coffee')).toBeInTheDocument()
  })

  it('queries the correct month date range and sort', async () => {
    const fetchMock = vi.fn(async () => json(page([])))
    vi.stubGlobal('fetch', fetchMock)
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TopExpenses month="2025-02" currency="EUR" />
      </QueryClientProvider>,
    )

    await screen.findByText('No expenses this month')

    const url = new URL((fetchMock.mock.calls[0] as unknown as [string])[0], 'http://x')
    expect(url.searchParams.get('type')).toBe('EXPENSE')
    expect(url.searchParams.get('from')).toBe('2025-02-01')
    expect(url.searchParams.get('to')).toBe('2025-02-28')
    expect(url.searchParams.get('sort')).toBe('amount,desc')
    expect(url.searchParams.get('size')).toBe('5')
  })
})
