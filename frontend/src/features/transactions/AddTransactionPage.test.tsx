import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../components/ui/Toast'
import AddTransactionPage from './AddTransactionPage'
import { todayIso } from './schemas'

const account = { id: 'a1', name: 'Current', type: 'CURRENT', currency: 'EUR', openingBalance: 0, currentBalance: 500, status: 'ACTIVE', createdAt: '2025-01-01T00:00:00Z' }
const category = { id: 'c1', name: 'Food', createdAt: '2025-01-01T00:00:00Z', transactionCount: 2, budgetCount: 0 }

const original = {
  id: 't1',
  accountId: 'a1',
  type: 'EXPENSE',
  amount: 42.75,
  categoryId: 'c1',
  categoryName: 'Food',
  description: 'Weekly shop',
  transactionDate: '2025-02-03',
  reversedAt: null,
  createdAt: '2025-02-03T10:00:00Z',
  updatedAt: '2025-02-03T10:00:00Z',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function renderPage(url = '/transactions/new') {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter initialEntries={[url]}>
          <AddTransactionPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('AddTransactionPage', () => {
  const fetchMock = vi.fn()
  const asked = (part: string) => fetchMock.mock.calls.map(([url]) => String(url)).filter((u) => u.includes(part))

  beforeEach(() => {
    window.localStorage.clear()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/accounts')) return json([account])
      if (url.startsWith('/api/v1/categories')) return json([category])
      if (url.startsWith('/api/v1/transactions/descriptions')) return json([])
      if (url === '/api/v1/transactions/t1') return json(original)
      return json([])
    })
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('opens an empty form and never asks for a transaction to copy', async () => {
    renderPage()

    expect(await screen.findByLabelText('Amount')).toHaveValue('')
    expect(screen.getByRole('heading', { name: 'Add transaction' })).toBeInTheDocument()
    expect(asked('/api/v1/transactions/t1')).toHaveLength(0)
  })

  it('fills the form from the transaction named in the address, dated today', async () => {
    renderPage('/transactions/new?duplicate=t1')

    expect(await screen.findByLabelText('Amount')).toHaveValue('42.75')
    expect(screen.getByLabelText('Description')).toHaveValue('Weekly shop')
    expect(screen.getByLabelText('Category')).toHaveValue('c1')
    expect(screen.getByLabelText('Date')).toHaveValue(todayIso())
    expect(screen.getByRole('heading', { name: 'Copy transaction' })).toBeInTheDocument()
    // the figures come from the server, not from anything the page was handed
    expect(asked('/api/v1/transactions/t1')).toHaveLength(1)
  })

  it('says so and opens an empty form when the transaction cannot be read', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/accounts')) return json([account])
      if (url.startsWith('/api/v1/categories')) return json([category])
      if (url === '/api/v1/transactions/t1') return json({ title: 'Not Found', detail: 'Transaction not found' }, 404)
      return json([])
    })

    renderPage('/transactions/new?duplicate=t1')

    expect(await screen.findByText('That transaction could not be copied, so the form starts empty.')).toBeInTheDocument()
    expect(screen.getByLabelText('Amount')).toHaveValue('')
  })

  it('does not copy a transfer leg, which belongs to its transfer', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/accounts')) return json([account])
      if (url.startsWith('/api/v1/categories')) return json([category])
      if (url === '/api/v1/transactions/t1') return json({ ...original, type: 'TRANSFER_OUT' })
      return json([])
    })

    renderPage('/transactions/new?duplicate=t1')

    expect(await screen.findByText('That transaction could not be copied, so the form starts empty.')).toBeInTheDocument()
    expect(screen.getByLabelText('Amount')).toHaveValue('')
  })
})
