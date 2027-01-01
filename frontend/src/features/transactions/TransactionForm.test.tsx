import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Account, Category, Transaction } from '../../api/types'
import { ToastProvider } from '../../components/ui/Toast'
import { TransactionForm } from './TransactionForm'
import { latestAllowedDate, todayIso } from './schemas'

const accounts: Account[] = [
  { id: 'a1', name: 'Current', type: 'CURRENT', currency: 'EUR', openingBalance: 0, currentBalance: 100, status: 'ACTIVE', createdAt: '2025-01-01T00:00:00Z' },
]
const categories: Category[] = [
  { id: 'c1', name: 'Food', createdAt: '2025-01-01T00:00:00Z', transactionCount: 4, budgetCount: 1 },
]

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const twoAccounts: Account[] = [
  ...accounts,
  { id: 'a2', name: 'Savings', type: 'SAVINGS', currency: 'EUR', openingBalance: 0, currentBalance: 500, status: 'ACTIVE', createdAt: '2025-01-01T00:00:00Z' },
]

function renderForm(onDone = vi.fn(), formAccounts: Account[] = accounts, template?: Transaction) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <TransactionForm accounts={formAccounts} categories={categories} template={template} onDone={onDone} onCancel={vi.fn()} />
      </ToastProvider>
    </QueryClientProvider>,
  )
  return onDone
}

const original: Transaction = {
  id: 't-original',
  accountId: 'a2',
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

const postedBodies = (fetchMock: ReturnType<typeof vi.fn>, urlPart: string) =>
  fetchMock.mock.calls
    .filter(([url, init]) => String(url).includes(urlPart) && init?.method === 'POST')
    .map(([, init]) => JSON.parse(init.body))

describe('TransactionForm', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    window.localStorage.clear()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(json([]))
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it.each([
    ['', 'Amount is required'],
    ['0', 'Amount must be at least 0.01'],
    ['-5', 'Enter an amount like 12.50 (at most two decimals)'],
    ['12.345', 'Enter an amount like 12.50 (at most two decimals)'],
    ['abc', 'Enter an amount like 12.50 (at most two decimals)'],
  ])('rejects the amount %j before calling the server', async (amount, message) => {
    renderForm()

    if (amount) await userEvent.type(screen.getByLabelText('Amount'), amount)
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(postedBodies(fetchMock, '/transactions')).toHaveLength(0)
  })

  it('starts on the account used for the last transaction and ignores an unknown remembered account', async () => {
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST' ? json({ id: 't1' }, 201) : json([]),
    )
    const first = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider>
          <TransactionForm accounts={twoAccounts} categories={categories} onDone={vi.fn()} onCancel={vi.fn()} />
        </ToastProvider>
      </QueryClientProvider>,
    )
    expect(screen.getByLabelText('Account')).toHaveValue('a1')
    await userEvent.selectOptions(screen.getByLabelText('Account'), 'a2')
    await userEvent.type(screen.getByLabelText('Amount'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))
    await waitFor(() => expect(postedBodies(fetchMock, '/transactions')).toHaveLength(1))
    first.unmount()

    renderForm(vi.fn(), twoAccounts)
    expect(screen.getByLabelText('Account')).toHaveValue('a2')
  })

  it('falls back to the first account when the remembered one is not available', () => {
    window.localStorage.setItem('fintrack.lastAccountId', 'not-mine')
    renderForm(vi.fn(), twoAccounts)
    expect(screen.getByLabelText('Account')).toHaveValue('a1')
  })

  it('does not accept a date in the future', async () => {
    renderForm()
    const farFuture = `${Number(latestAllowedDate().slice(0, 4)) + 1}-01-01`

    await userEvent.type(screen.getByLabelText('Amount'), '10')
    const date = screen.getByLabelText('Date')
    await userEvent.clear(date)
    await userEvent.type(date, farFuture)
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))

    expect(await screen.findByText('The date cannot be in the future')).toBeInTheDocument()
  })

  it('sends an expense with the chosen category and an exact numeric amount', async () => {
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST' ? json({ id: 't1' }, 201) : json([]),
    )
    const onDone = renderForm()

    await userEvent.type(screen.getByLabelText('Amount'), '12.50')
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'c1')
    await userEvent.type(screen.getByLabelText('Description'), '  Lunch ')
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const [body] = postedBodies(fetchMock, '/transactions')
    expect(body).toMatchObject({ accountId: 'a1', type: 'EXPENSE', amount: 12.5, categoryId: 'c1', description: 'Lunch' })
  })

  it('creates a new category first and then uses its id', async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && String(url).includes('/categories')) return json({ id: 'new-cat', name: 'Gifts' }, 201)
      if (init?.method === 'POST') return json({ id: 't1' }, 201)
      return json([])
    })
    renderForm()

    await userEvent.type(screen.getByLabelText('Amount'), '20')
    await userEvent.selectOptions(screen.getByLabelText('Category'), '__new__')
    await userEvent.type(await screen.findByLabelText('New category name'), 'Gifts')
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))

    await waitFor(() => expect(postedBodies(fetchMock, '/transactions')).toHaveLength(1))
    expect(postedBodies(fetchMock, '/categories')[0]).toEqual({ name: 'Gifts' })
    expect(postedBodies(fetchMock, '/transactions')[0].categoryId).toBe('new-cat')
  })

  it('asks for a name when "new category" is chosen but left empty', async () => {
    renderForm()

    await userEvent.type(screen.getByLabelText('Amount'), '20')
    await userEvent.selectOptions(screen.getByLabelText('Category'), '__new__')
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))

    expect(await screen.findByText('Enter a name for the new category')).toBeInTheDocument()
  })

  it('shows "insufficient funds" on the amount field', async () => {
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? json({ title: 'Business rule violated', detail: 'Insufficient funds in the account' }, 422)
        : json([]),
    )
    renderForm()

    await userEvent.type(screen.getByLabelText('Amount'), '500')
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))

    expect(await screen.findByText('Insufficient funds in the account')).toBeInTheDocument()
  })

  describe('the budget the entry counts against', () => {
    const budget = (overrides: Record<string, unknown> = {}) => ({
      id: 'b1',
      categoryId: 'c1',
      categoryName: 'Food',
      month: todayIso().slice(0, 7),
      currency: 'EUR',
      amount: 300,
      spent: 100,
      remaining: 200,
      utilisationPercent: 33.3,
      exceeded: false,
      ...overrides,
    })

    const withBudgets = (budgets: unknown[]) =>
      fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.method === 'POST') return json({ id: 't1' }, 201)
        if (String(url).includes('/budgets')) return json(budgets)
        return json([])
      })

    function renderEdit(transaction: Transaction) {
      render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <ToastProvider>
            <TransactionForm
              accounts={twoAccounts}
              categories={categories}
              transaction={transaction}
              onDone={vi.fn()}
              onCancel={vi.fn()}
            />
          </ToastProvider>
        </QueryClientProvider>,
      )
    }

    it('says what is left of the budget once a category is chosen', async () => {
      withBudgets([budget()])
      renderForm()

      await userEvent.selectOptions(screen.getByLabelText('Category'), 'c1')

      expect(await screen.findByText('Food: €200.00 left of €300.00 this month.')).toBeInTheDocument()
    })

    it('says what this entry would leave as the amount is typed', async () => {
      withBudgets([budget()])
      renderForm()

      await userEvent.selectOptions(screen.getByLabelText('Category'), 'c1')
      await screen.findByText(/left of/)
      await userEvent.type(screen.getByLabelText('Amount'), '25.50')

      expect(await screen.findByText('Food: €200.00 left of €300.00 this month. This one leaves €174.50.')).toBeInTheDocument()
    })

    it('warns when the entry would take the budget past its limit', async () => {
      withBudgets([budget({ spent: 290, remaining: 10 })])
      renderForm()

      await userEvent.selectOptions(screen.getByLabelText('Category'), 'c1')
      await userEvent.type(screen.getByLabelText('Amount'), '40')

      const line = await screen.findByText(/This one takes it €30.00 over\./)
      expect(line).toHaveTextContent('Food: €10.00 left of €300.00 this month.')
      expect(line.className).toContain('text-amber-700')
    })

    it('says so when the budget is already overspent', async () => {
      withBudgets([budget({ spent: 312, remaining: -12, exceeded: true })])
      renderForm()

      await userEvent.selectOptions(screen.getByLabelText('Category'), 'c1')

      expect(await screen.findByText('Food: €12.00 over the €300.00 budget for this month.')).toBeInTheDocument()
    })

    it('counts only the change when an existing expense is edited', async () => {
      withBudgets([budget({ spent: 100 })])
      renderEdit({ ...original, amount: 20, transactionDate: todayIso() })

      // The 20.00 already in `spent` is this transaction's own, so €220.00 is free for it.
      expect(await screen.findByText(/Food: €220\.00 left of €300\.00 this month\./)).toBeInTheDocument()
    })

    it('says nothing for income, for an unbudgeted category or before a category is chosen', async () => {
      withBudgets([budget()])
      renderForm()

      expect(screen.queryByText(/left of/)).not.toBeInTheDocument() // no category yet

      await userEvent.click(screen.getByLabelText('Income'))
      await userEvent.selectOptions(screen.getByLabelText('Category'), 'c1')
      await waitFor(() => expect(screen.queryByText(/left of/)).not.toBeInTheDocument())

      expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/budgets'))).toHaveLength(0)
    })

    it('stays quiet when the month has no budget for that category', async () => {
      withBudgets([budget({ categoryId: 'other', categoryName: 'Rent' })])
      renderForm()

      await userEvent.selectOptions(screen.getByLabelText('Category'), 'c1')
      await waitFor(() =>
        expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/budgets')).length).toBeGreaterThan(0),
      )

      expect(screen.queryByText(/left of/)).not.toBeInTheDocument()
    })

    it('carries on without a line when the budgets cannot be read', async () => {
      fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.method === 'POST') return json({ id: 't1' }, 201)
        if (String(url).includes('/budgets')) return json({ title: 'Server error' }, 500)
        return json([])
      })
      renderForm()

      await userEvent.selectOptions(screen.getByLabelText('Category'), 'c1')
      await userEvent.type(screen.getByLabelText('Amount'), '12.50')
      await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))

      await waitFor(() => expect(postedBodies(fetchMock, '/transactions')).toHaveLength(1))
      expect(screen.queryByText(/left of/)).not.toBeInTheDocument()
    })
  })

  describe('past descriptions', () => {
    const withDescriptions = (values: string[]) =>
      fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.method === 'POST') return json({ id: 't1' }, 201)
        if (String(url).includes('/transactions/descriptions')) return json(values)
        return json([])
      })

    const suggestionValues = () =>
      Array.from(document.querySelectorAll('#tx-description-options option')).map((option) =>
        option.getAttribute('value'),
      )

    it('offers the descriptions this user has written before', async () => {
      withDescriptions(['Weekly groceries', 'Morning coffee'])
      renderForm()

      await waitFor(() => expect(suggestionValues()).toEqual(['Weekly groceries', 'Morning coffee']))
      expect(screen.getByLabelText('Description')).toHaveAttribute('list', 'tx-description-options')
      expect(screen.getByText('Start typing to pick one you have used before')).toBeInTheDocument()
    })

    it('asks the server for them instead of guessing from the page', async () => {
      withDescriptions(['Morning coffee'])
      renderForm()

      await waitFor(() => expect(suggestionValues()).toEqual(['Morning coffee']))
      const asked = fetchMock.mock.calls.filter(([url, init]) => {
        return String(url).includes('/transactions/descriptions') && init?.method !== 'POST'
      })
      expect(asked).toHaveLength(1)
    })

    it('leaves the field a plain text field when there is nothing to suggest', async () => {
      withDescriptions([])
      renderForm()

      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(screen.getByLabelText('Description')).not.toHaveAttribute('list')
      expect(document.querySelector('#tx-description-options')).toBeNull()
    })

    it('still lets a description be typed when the suggestions cannot be loaded', async () => {
      fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.method === 'POST') return json({ id: 't1' }, 201)
        if (String(url).includes('/transactions/descriptions')) return json({ detail: 'nope' }, 500)
        return json([])
      })
      const onDone = renderForm()

      await userEvent.type(screen.getByLabelText('Amount'), '9.99')
      await userEvent.type(screen.getByLabelText('Description'), 'Typed by hand')
      await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))

      await waitFor(() => expect(onDone).toHaveBeenCalled())
      expect(postedBodies(fetchMock, '/transactions')[0].description).toBe('Typed by hand')
    })

    it('sends a chosen suggestion as the description', async () => {
      withDescriptions(['Weekly groceries'])
      const onDone = renderForm()

      await waitFor(() => expect(suggestionValues()).toEqual(['Weekly groceries']))
      await userEvent.type(screen.getByLabelText('Amount'), '30')
      await userEvent.type(screen.getByLabelText('Description'), 'Weekly groceries')
      await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))

      await waitFor(() => expect(onDone).toHaveBeenCalled())
      expect(postedBodies(fetchMock, '/transactions')[0].description).toBe('Weekly groceries')
    })
  })

  describe('copying a transaction', () => {
    it('starts from the original but dated today, and saves it as a new transaction', async () => {
      fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
        init?.method === 'POST' ? json({ id: 't2' }, 201) : json([]),
      )
      const onDone = renderForm(vi.fn(), twoAccounts, original)

      expect(screen.getByLabelText('Amount')).toHaveValue('42.75')
      expect(screen.getByLabelText('Account')).toHaveValue('a2')
      expect(screen.getByLabelText('Category')).toHaveValue('c1')
      expect(screen.getByLabelText('Description')).toHaveValue('Weekly shop')
      expect(screen.getByLabelText('Date')).toHaveValue(todayIso())

      await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }))

      await waitFor(() => expect(onDone).toHaveBeenCalled())
      const [body] = postedBodies(fetchMock, '/transactions')
      expect(body).toMatchObject({
        accountId: 'a2',
        type: 'EXPENSE',
        amount: 42.75,
        categoryId: 'c1',
        description: 'Weekly shop',
        transactionDate: todayIso(),
      })
      // a copy is a new entry: nothing is sent to the original
      expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(0)
    })

    it('copies the type of money coming in as well', () => {
      renderForm(vi.fn(), twoAccounts, { ...original, type: 'INCOME' })

      expect(screen.getByLabelText('Income')).toBeChecked()
    })

    it('leaves an account or category the user no longer has for them to choose', () => {
      renderForm(vi.fn(), accounts, { ...original, accountId: 'gone', categoryId: 'also-gone' })

      expect(screen.getByLabelText('Account')).toHaveValue('a1')
      expect(screen.getByLabelText('Category')).toHaveValue('')
      // the rest of the copy is still there
      expect(screen.getByLabelText('Amount')).toHaveValue('42.75')
    })
  })
})
