import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../components/ui/Toast'
import { currentMonth, formatMonth, shiftMonth } from '../../lib/format'
import BudgetsPage from './BudgetsPage'

const budget = (overrides = {}) => ({
  id: 'b1', categoryId: 'c1', categoryName: 'Groceries', month: '2025-03', currency: 'EUR',
  amount: 200, spent: 150.5, remaining: 49.5, utilisationPercent: 75.3, exceeded: false, ...overrides,
})
const categories = [
  { id: 'c1', name: 'Groceries', createdAt: '', transactionCount: 0, budgetCount: 1 },
  { id: 'c2', name: 'Travel', createdAt: '', transactionCount: 0, budgetCount: 0 },
]
const spendingReport = (entries: unknown[] = []) => ({
  currency: 'EUR', month: currentMonth(), totalSpent: 0, previousMonth: shiftMonth(currentMonth(), -1), categories: entries,
})
const spentOn = (categoryId: string | null, categoryName: string, amount: number) => ({
  categoryId, categoryName, amount, percentage: 0, previousAmount: 0, change: 0,
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <BudgetsPage />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('BudgetsPage', () => {
  const fetchMock = vi.fn()
  let budgets: unknown[]
  let spending: unknown

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    budgets = [budget()]
    spending = spendingReport()
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/api/v1/categories')) return json(categories)
      if (url.startsWith('/api/v1/dashboard/categories')) return json(spending)
      if (url.startsWith('/api/v1/accounts')) return json([])
      if (url.startsWith('/api/v1/budgets') && init?.method === 'POST') return json(budget(), 201)
      return json(budgets)
    })
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('shows how much of each budget is used, with an accessible progress bar', async () => {
    renderPage()

    expect(await screen.findByText('€150.50 of €200.00')).toBeInTheDocument()
    expect(screen.getByText(/75.3% used/)).toBeInTheDocument()
    expect(screen.getByText(/€49.50 left/)).toBeInTheDocument()
    const bar = screen.getByRole('progressbar', { name: 'Groceries budget used' })
    expect(bar).toHaveAttribute('aria-valuenow', '75.3')
  })

  it('flags an overspent budget in words, not just colour, and caps the bar at full', async () => {
    budgets = [budget({ spent: 250, remaining: -50, utilisationPercent: 125, exceeded: true })]

    renderPage()

    expect(await screen.findByText('Over budget')).toBeInTheDocument()
    expect(screen.getByText(/€50.00 over/)).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  })

  it('shows a Warning label and amber summary text when a budget is between 80 and 100 percent used', async () => {
    budgets = [budget({ spent: 170, remaining: 30, utilisationPercent: 85, exceeded: false })]

    renderPage()

    expect(await screen.findByText('Warning')).toBeInTheDocument()
    expect(screen.queryByText('Over budget')).not.toBeInTheDocument()
    const summary = screen.getByText(/85% used/)
    expect(summary).toHaveClass('text-amber-700')
  })

  it('shows no state label when a budget is below the warning threshold', async () => {
    renderPage()

    await screen.findByText('€150.50 of €200.00')

    expect(screen.queryByText('Warning')).not.toBeInTheDocument()
    expect(screen.queryByText('Over budget')).not.toBeInTheDocument()
  })

  it('shows a daily allowance for a budget of the current month only', async () => {
    budgets = [budget({ month: currentMonth() }), budget({ id: 'b2', categoryName: 'Travel' })]

    renderPage()
    await screen.findByText('Travel')

    expect(screen.getAllByText(/a day for the \d+ days left|on the last day of the month/)).toHaveLength(1)
  })

  it('guides the user when there are no budgets', async () => {
    budgets = []

    renderPage()

    expect(await screen.findByText('No budgets for this month')).toBeInTheDocument()
  })

  it("offers to copy last month's budgets into an empty month, then shows them", async () => {
    let copied = false
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/api/v1/categories')) return json(categories)
      if (url.startsWith('/api/v1/dashboard/categories')) return json(spending)
      if (url.startsWith('/api/v1/accounts')) return json([])
      if (url === '/api/v1/budgets/copy' && init?.method === 'POST') {
        copied = true
        return json([budget()])
      }
      const month = new URL(url, 'http://localhost').searchParams.get('month')
      return json(month !== currentMonth() || copied ? [budget()] : [])
    })
    renderPage()

    const previous = formatMonth(shiftMonth(currentMonth(), -1))
    await userEvent.click(await screen.findByRole('button', { name: `Copy from ${previous}` }))

    expect(await screen.findByText('€150.50 of €200.00')).toBeInTheDocument()
    expect(screen.getByText(`Copied 1 budget from ${previous}`)).toBeInTheDocument()
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(post[1].body)).toEqual({ month: currentMonth() })
  })

  it('does not offer to copy when last month had no budgets either', async () => {
    budgets = []

    renderPage()
    await screen.findByText('No budgets for this month')

    await waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => String(url).startsWith('/api/v1/budgets'))).toHaveLength(2))
    expect(screen.queryByRole('button', { name: /^Copy from/ })).not.toBeInTheDocument()
  })

  it('creates a budget for the shown month with a numeric amount', async () => {
    renderPage()
    await screen.findByText('€150.50 of €200.00')

    await userEvent.click(screen.getByRole('button', { name: 'New budget' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.selectOptions(within(dialog).getByLabelText('Category'), 'c2')
    await userEvent.type(within(dialog).getByLabelText('Monthly limit'), '300')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create budget' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(post[1].body)).toMatchObject({ categoryId: 'c2', amount: 300, currency: 'EUR' })
    expect(JSON.parse(post[1].body).month).toMatch(/^\d{4}-\d{2}$/)
  })

  it('names the month\u2019s spending that has no budget, and offers to set one', async () => {
    spending = spendingReport([spentOn('c2', 'Travel', 120.5), spentOn('c1', 'Groceries', 300), spentOn(null, 'No category', 80)])

    renderPage()

    const card = (await screen.findByRole('heading', { name: 'Spending with no budget' })).closest('section')!
    // Groceries already has a budget, and uncategorised spending cannot have one.
    expect(within(card).getByText('Travel')).toBeInTheDocument()
    expect(within(card).getByText('\u20ac120.50 spent')).toBeInTheDocument()
    expect(within(card).queryByText('Groceries')).not.toBeInTheDocument()
    expect(within(card).queryByText('No category')).not.toBeInTheDocument()
  })

  it('opens the new-budget form on the suggested category and amount, and creates it unchanged', async () => {
    spending = spendingReport([spentOn('c2', 'Travel', 120.5)])

    renderPage()
    const card = (await screen.findByRole('heading', { name: 'Spending with no budget' })).closest('section')!

    await userEvent.click(within(card).getByRole('button', { name: 'Set a budget' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByLabelText('Category')).toHaveValue('c2')
    expect(within(dialog).getByLabelText('Monthly limit')).toHaveValue('120.50')

    await userEvent.click(within(dialog).getByRole('button', { name: 'Create budget' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(post[1].body)).toMatchObject({ categoryId: 'c2', amount: 120.5, currency: 'EUR' })
  })

  it('shows no suggestion card when every category spent on already has a budget', async () => {
    spending = spendingReport([spentOn('c1', 'Groceries', 300)])

    renderPage()
    await screen.findByText('\u20ac150.50 of \u20ac200.00')

    expect(screen.queryByRole('heading', { name: 'Spending with no budget' })).not.toBeInTheDocument()
  })

  it('leaves the New budget form empty when it is not opened from a suggestion', async () => {
    spending = spendingReport([spentOn('c2', 'Travel', 120.5)])

    renderPage()
    await screen.findByText('\u20ac150.50 of \u20ac200.00')

    await userEvent.click(screen.getByRole('button', { name: 'New budget' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByLabelText('Category')).toHaveValue('')
    expect(within(dialog).getByLabelText('Monthly limit')).toHaveValue('')
  })

  it('validates the limit and shows a duplicate-budget message from the server', async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/api/v1/categories')) return json(categories)
      if (url.startsWith('/api/v1/dashboard/categories')) return json(spending)
      if (url.startsWith('/api/v1/accounts')) return json([])
      if (init?.method === 'POST') return json({ title: 'Conflict', detail: 'A budget for this category, month and currency already exists. Update it instead.' }, 409)
      return json(budgets)
    })
    renderPage()
    await screen.findByText('€150.50 of €200.00')

    await userEvent.click(screen.getByRole('button', { name: 'New budget' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create budget' }))
    // The "Choose a category" option label would also match a text query, so read the error messages by role.
    const messages = (await within(dialog).findAllByRole('alert')).map((el) => el.textContent)
    expect(messages).toEqual(['Choose a category', 'Amount is required'])

    await userEvent.selectOptions(within(dialog).getByLabelText('Category'), 'c1')
    await userEvent.type(within(dialog).getByLabelText('Monthly limit'), '100')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create budget' }))

    expect(await within(dialog).findByText(/already exists/)).toBeInTheDocument()
  })

  it('shows totals across all budgets when there is more than one', async () => {
    budgets = [
      budget({ id: 'b1', categoryName: 'Groceries', amount: 200, spent: 150.5 }),
      budget({ id: 'b2', categoryName: 'Travel', amount: 100, spent: 60 }),
    ]

    renderPage()

    expect(await screen.findByLabelText('Budget totals')).toBeInTheDocument()
    expect(screen.getByLabelText('Budget totals')).toHaveTextContent(/€210\.50/)
    expect(screen.getByLabelText('Budget totals')).toHaveTextContent(/€300\.00/)
  })

  it('hides the totals row when there is only one budget', async () => {
    renderPage()
    await screen.findByText('Groceries')

    expect(screen.queryByLabelText('Budget totals')).not.toBeInTheDocument()
  })
})
