import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '../../components/ui/Toast'
import AccountsPage from './AccountsPage'

const current = {
  id: 'a1', name: 'Current', type: 'CURRENT', currency: 'EUR', openingBalance: 100, currentBalance: 250.5,
  status: 'ACTIVE', createdAt: '2025-01-01T00:00:00Z',
}
const empty = { ...current, id: 'a2', name: 'Old wallet', type: 'CASH', currentBalance: 0, openingBalance: 0 }

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function renderPage() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider>
          <AccountsPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('AccountsPage', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('the account name links to transactions filtered by that account', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return json([current, empty])
    })
    renderPage()

    const link = await screen.findByRole('link', { name: 'Current' })
    expect(link).toHaveAttribute('href', '/transactions?accountId=a1')
  })

  it('lists accounts with their balances and only lets an empty account be archived', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return json([current, empty])
    })

    renderPage()

    expect(await screen.findAllByText('€250.50')).not.toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Archive Current' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Archive Old wallet' })).toBeEnabled()
  })

  it('shows the month the account was opened in the account meta row', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return json([current])
    })
    renderPage()

    expect(await screen.findByText(/opened January 2025/)).toBeInTheDocument()
  })

  it('shows an empty state with a way forward when there are no accounts', async () => {
    fetchMock.mockResolvedValue(json([]))

    renderPage()

    expect(await screen.findByText('No accounts yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create an account' })).toBeInTheDocument()
  })

  it('renders a sparkline for active accounts when balance history is available', async () => {
    const history = {
      currency: 'EUR',
      points: [
        { date: '2026-11-01', balance: 100 },
        { date: '2026-11-15', balance: 180 },
        { date: '2026-12-01', balance: 250.5 },
      ],
    }
    fetchMock.mockImplementation(async (url: string) =>
      String(url).includes('/balance-history') ? json(history) : json([current]),
    )

    renderPage()

    await screen.findAllByText('€250.50')
    expect(document.querySelector('svg path')).not.toBeNull()
  })

  it('validates the new-account form before calling the server', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return json([])
    })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'New account' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create account' }))

    expect(await within(dialog).findByText('Name is required')).toBeInTheDocument()
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Savings')
    await userEvent.type(within(dialog).getByLabelText('Opening balance'), '12.345')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create account' }))

    expect(await within(dialog).findByText(/at most two decimals/)).toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0)
  })

  it('sends the opening balance as a number and closes on success', async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return init?.method === 'POST' ? json({ ...current, id: 'a3', name: 'Savings', currentBalance: 1200.5 }, 201) : json([])
    })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'New account' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Name'), '  Savings ')
    await userEvent.type(within(dialog).getByLabelText('Opening balance'), '1200.50')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(post[1].body)).toEqual({ name: 'Savings', type: 'CURRENT', currency: 'EUR', openingBalance: 1200.5 })
  })

  it('shows a net total at the bottom of the list for single-currency active accounts', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return json([current, empty])
    })
    renderPage()

    // current (€250.50) + empty (€0) = €250.50
    expect(await screen.findByText('Net total')).toBeInTheDocument()
    const totals = screen.getAllByText('€250.50')
    expect(totals.length).toBeGreaterThan(0)
  })

  it('does not show a net total when there are no active accounts', async () => {
    const archived = { ...empty, status: 'ARCHIVED' }
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return json([archived])
    })
    renderPage()

    await screen.findByText('Old wallet')
    expect(screen.queryByText('Net total')).not.toBeInTheDocument()
  })

  it('shows a net total per currency when accounts use different currencies', async () => {
    const eur = current
    const gbp = { ...empty, id: 'a3', name: 'GBP account', currency: 'GBP', currentBalance: 100, openingBalance: 100 }
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return json([eur, gbp])
    })
    renderPage()

    const label = await screen.findByText('Net total')
    const footer = label.closest('div')!
    expect(within(footer).getByText('€250.50')).toBeInTheDocument()
    expect(within(footer).getByText('£100.00')).toBeInTheDocument()
  })

  it('shows the server message on the name field when the name is already taken', async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return init?.method === 'POST'
        ? json({ title: 'Conflict', detail: "You already have an active account named 'Savings'" }, 409)
        : json([])
    })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'New account' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Savings')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create account' }))

    expect(await within(dialog).findByText(/already have an active account/)).toBeInTheDocument()
  })

  it('shows the net change from opening balance when it differs', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return json([current])
    })
    renderPage()

    await screen.findByRole('link', { name: 'Current' })
    expect(screen.getByLabelText('Up €150.50 from opening')).toBeInTheDocument()
  })

  it('hides the opening-balance diff when current equals opening', async () => {
    const flat = { ...current, currentBalance: 100, openingBalance: 100 }
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes('/balance-history')) return json({ currency: 'EUR', points: [] })
      return json([flat])
    })
    renderPage()

    await screen.findByRole('link', { name: 'Current' })
    expect(screen.queryByLabelText(/from opening/)).not.toBeInTheDocument()
  })
})
