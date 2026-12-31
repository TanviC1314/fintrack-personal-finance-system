import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../components/ui/Toast'
import TransfersPage from './TransfersPage'

const current = {
  id: 'a1', name: 'Current', type: 'CURRENT', currency: 'EUR', openingBalance: 0, currentBalance: 500,
  status: 'ACTIVE', createdAt: '2025-01-01T00:00:00Z',
}
const savings = { ...current, id: 'a2', name: 'Savings', type: 'SAVINGS', currentBalance: 900 }

const transfer = {
  id: 't1', sourceAccountId: 'a1', destinationAccountId: 'a2', amount: 25.5,
  description: 'Rainy day', transferDate: '2026-03-04', createdAt: '2026-03-04T10:00:00Z',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function page(content: unknown[]) {
  return { content, page: 0, size: 10, totalElements: content.length, totalPages: content.length ? 1 : 0 }
}

function renderPage(accounts = [current, savings], transfers = [transfer]) {
  const fetchMock = vi.fn(async (url: string) => {
    const path = String(url)
    if (path.includes('/transfers')) return json(page(transfers))
    return json(accounts)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider>
          <TransfersPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
  return fetchMock
}

/** Every /transfers URL the page has asked the server for, in order. */
function transferCalls(fetchMock: ReturnType<typeof vi.fn>): string[] {
  return fetchMock.mock.calls.map((call) => String(call[0])).filter((url) => url.includes('/transfers'))
}

describe('TransfersPage account filter', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:csv'),
      revokeObjectURL: vi.fn(),
    }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('asks for every account until one is chosen', async () => {
    const fetchMock = renderPage()

    expect(await screen.findByText('Rainy day', { exact: false })).toBeInTheDocument()
    expect(transferCalls(fetchMock).every((url) => !url.includes('accountId='))).toBe(true)
  })

  it('filters the history by the chosen account, matching either side of a transfer', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })

    await userEvent.selectOptions(screen.getByLabelText('Account'), 'a2')

    await waitFor(() => expect(transferCalls(fetchMock).some((url) => url.includes('accountId=a2'))).toBe(true))
  })

  it('hides the filter when there is only one account to choose between', async () => {
    renderPage([current])

    await screen.findByText('Rainy day', { exact: false })
    expect(screen.queryByLabelText('Account')).not.toBeInTheDocument()
  })

  it('offers a way back to every transfer when the chosen account has none', async () => {
    const fetchMock = renderPage([current, savings], [])
    await screen.findByText('No transfers yet')

    await userEvent.selectOptions(screen.getByLabelText('Account'), 'a1')
    expect(await screen.findByText('No transfers for this account')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show all transfers' }))

    expect(await screen.findByText('No transfers yet')).toBeInTheDocument()
    expect(transferCalls(fetchMock).at(-1)).not.toContain('accountId=')
  })

  it('exports only the filtered account when the filter is on', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })
    await userEvent.selectOptions(screen.getByLabelText('Account'), 'a1')
    await waitFor(() => expect(transferCalls(fetchMock).some((url) => url.includes('accountId=a1'))).toBe(true))

    await userEvent.click(screen.getByRole('button', { name: 'Export transfers as CSV' }))

    await waitFor(() => {
      const exportCall = transferCalls(fetchMock).find((url) => url.includes('size=1000'))
      expect(exportCall).toContain('accountId=a1')
    })
  })

  it('goes back to the first page when the account changes', async () => {
    const fetchMock = renderPage([current, savings], [transfer, { ...transfer, id: 't2', description: 'Second' }])
    await screen.findByText('Rainy day', { exact: false })

    await userEvent.selectOptions(screen.getByLabelText('Account'), 'a2')

    await waitFor(() => {
      const last = transferCalls(fetchMock).at(-1) ?? ''
      expect(last).toContain('accountId=a2')
      expect(last).toContain('page=0')
    })
  })

  it('still shows both sides of a transfer while filtered', async () => {
    renderPage()
    await screen.findByText('Rainy day', { exact: false })

    await userEvent.selectOptions(screen.getByLabelText('Account'), 'a1')

    const history = screen.getByRole('region', { name: 'Transfer history' })
    await waitFor(() => {
      const row = within(history).getByRole('listitem')
      expect(within(row).getByText('Current')).toBeInTheDocument()
      expect(within(row).getByText('Savings')).toBeInTheDocument()
    })
  })
})

describe('TransfersPage date range filter', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:csv'),
      revokeObjectURL: vi.fn(),
    }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('asks for no date bounds until one is chosen', async () => {
    const fetchMock = renderPage()

    await screen.findByText('Rainy day', { exact: false })
    expect(transferCalls(fetchMock).every((url) => !url.includes('from=') && !url.includes('to='))).toBe(true)
  })

  it('sends the chosen dates to the server rather than filtering the page in the browser', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })

    await userEvent.type(screen.getByLabelText('Transfers from date'), '2026-03-01')
    await waitFor(() => expect(transferCalls(fetchMock).at(-1)).toContain('from=2026-03-01'))

    await userEvent.type(screen.getByLabelText('Transfers to date'), '2026-03-31')
    await waitFor(() => {
      const last = transferCalls(fetchMock).at(-1) ?? ''
      expect(last).toContain('from=2026-03-01')
      expect(last).toContain('to=2026-03-31')
    })
  })

  it('keeps the account filter when a date is chosen, and starts again from the first page', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })
    await userEvent.selectOptions(screen.getByLabelText('Account'), 'a2')
    await waitFor(() => expect(transferCalls(fetchMock).at(-1)).toContain('accountId=a2'))

    await userEvent.type(screen.getByLabelText('Transfers from date'), '2026-03-01')

    await waitFor(() => {
      const last = transferCalls(fetchMock).at(-1) ?? ''
      expect(last).toContain('accountId=a2')
      expect(last).toContain('from=2026-03-01')
      expect(last).toContain('page=0')
    })
  })

  it('stops a range being set the wrong way round', async () => {
    renderPage()
    await screen.findByText('Rainy day', { exact: false })

    await userEvent.type(screen.getByLabelText('Transfers from date'), '2026-03-10')

    await waitFor(() => expect(screen.getByLabelText('Transfers to date')).toHaveAttribute('min', '2026-03-10'))
  })

  it('exports the same date range the history is showing', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })
    await userEvent.type(screen.getByLabelText('Transfers from date'), '2026-03-01')
    await waitFor(() => expect(transferCalls(fetchMock).at(-1)).toContain('from=2026-03-01'))

    await userEvent.click(screen.getByRole('button', { name: 'Export transfers as CSV' }))

    await waitFor(() => {
      const exportCall = transferCalls(fetchMock).find((url) => url.includes('size=1000'))
      expect(exportCall).toContain('from=2026-03-01')
    })
  })

  it('says when nothing moved between the chosen dates and offers a way back', async () => {
    const fetchMock = renderPage([current, savings], [])
    await screen.findByText('No transfers yet')

    await userEvent.type(screen.getByLabelText('Transfers from date'), '2026-03-01')
    expect(await screen.findByText('No transfers match these filters')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show all transfers' }))

    expect(await screen.findByText('No transfers yet')).toBeInTheDocument()
    expect(transferCalls(fetchMock).at(-1)).not.toContain('from=')
  })

  it('clears every filter at once', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })
    await userEvent.selectOptions(screen.getByLabelText('Account'), 'a1')
    await userEvent.type(screen.getByLabelText('Transfers from date'), '2026-03-01')
    await waitFor(() => expect(transferCalls(fetchMock).at(-1)).toContain('from=2026-03-01'))

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))

    await waitFor(() => {
      const last = transferCalls(fetchMock).at(-1) ?? ''
      expect(last).not.toContain('accountId=')
      expect(last).not.toContain('from=')
    })
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
  })

  it('filters to this month when the quick button is clicked', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })

    await userEvent.click(screen.getByRole('button', { name: 'This month' }))

    await waitFor(() => {
      const last = transferCalls(fetchMock).at(-1) ?? ''
      expect(last).toMatch(/from=\d{4}-\d{2}-01/)
      expect(last).toMatch(/to=\d{4}-\d{2}-\d{2}/)
    })
  })

  it('shows the total number of transfers in the history header', async () => {
    renderPage(undefined, [transfer, { ...transfer, id: 't2', description: 'Emergency fund' }])
    await screen.findByText('Rainy day', { exact: false })
    expect(await screen.findByText('2 transfers')).toBeInTheDocument()
  })

  it('filters to last month when the quick button is clicked', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })

    await userEvent.click(screen.getByRole('button', { name: 'Last month' }))

    await waitFor(() => {
      const last = transferCalls(fetchMock).at(-1) ?? ''
      expect(last).toMatch(/from=\d{4}-\d{2}-01/)
      expect(last).toMatch(/to=\d{4}-\d{2}-\d{2}/)
    })
  })
})

describe('TransfersPage description search', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:csv'),
      revokeObjectURL: vi.fn(),
    }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('asks for no search term until something is typed', async () => {
    const fetchMock = renderPage()

    await screen.findByText('Rainy day', { exact: false })
    expect(transferCalls(fetchMock).every((url) => !url.includes('q='))).toBe(true)
  })

  it('sends the typed words to the server rather than filtering the page in the browser', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })

    await userEvent.type(screen.getByLabelText('Search transfer description'), 'rainy')

    await waitFor(() => expect(transferCalls(fetchMock).at(-1)).toContain('q=rainy'))
  })

  it('keeps the account filter when words are typed, and starts again from the first page', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })
    await userEvent.selectOptions(screen.getByLabelText('Account'), 'a2')
    await waitFor(() => expect(transferCalls(fetchMock).at(-1)).toContain('accountId=a2'))

    await userEvent.type(screen.getByLabelText('Search transfer description'), 'rent')

    await waitFor(() => {
      const last = transferCalls(fetchMock).at(-1) ?? ''
      expect(last).toContain('accountId=a2')
      expect(last).toContain('q=rent')
      expect(last).toContain('page=0')
    })
  })

  it('exports the transfers the search matched, not the whole history', async () => {
    const fetchMock = renderPage()
    await screen.findByText('Rainy day', { exact: false })
    await userEvent.type(screen.getByLabelText('Search transfer description'), 'rainy')
    await waitFor(() => expect(transferCalls(fetchMock).at(-1)).toContain('q=rainy'))

    await userEvent.click(screen.getByRole('button', { name: 'Export transfers as CSV' }))

    await waitFor(() => {
      const exportCall = transferCalls(fetchMock).find((url) => url.includes('size=1000'))
      expect(exportCall).toContain('q=rainy')
    })
  })

  it('says when no transfer says that, and offers a way back', async () => {
    const fetchMock = renderPage([current, savings], [])
    await screen.findByText('No transfers yet')

    await userEvent.type(screen.getByLabelText('Search transfer description'), 'mortgage')
    expect(await screen.findByText('No transfers match these filters')).toBeInTheDocument()
    expect(screen.getByText(/never matched by a search/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show all transfers' }))

    expect(await screen.findByText('No transfers yet')).toBeInTheDocument()
    await waitFor(() => expect(transferCalls(fetchMock).at(-1)).not.toContain('q='))
  })

  it('empties the box when every filter is cleared', async () => {
    renderPage()
    await screen.findByText('Rainy day', { exact: false })
    const box = screen.getByLabelText('Search transfer description')
    await userEvent.type(box, 'rainy')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))

    await waitFor(() => expect(box).toHaveValue(''))
  })

  it('focuses the search box when / is pressed', async () => {
    renderPage()
    await screen.findByText('Rainy day', { exact: false })

    await userEvent.keyboard('/')

    expect(screen.getByLabelText('Search transfer description')).toHaveFocus()
  })
})
