import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category } from '../../api/types'
import { ToastProvider } from '../../components/ui/Toast'
import { CategoriesModal } from './CategoriesModal'

const category = (overrides: Partial<Category> = {}): Category => ({
  id: 'c1',
  name: 'Groceries',
  createdAt: '2026-01-01T00:00:00Z',
  transactionCount: 0,
  budgetCount: 0,
  ...overrides,
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function renderModal(categories: Category[]) {
  const fetchMock = vi.fn<(url: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async () =>
    json(categories),
  )
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <CategoriesModal onClose={vi.fn()} />
      </ToastProvider>
    </QueryClientProvider>,
  )
  return fetchMock
}

/** The row a category's name sits in, so a test can look only at that category's own controls. */
const rowOf = (name: string) => screen.getByText(name).closest('li') as HTMLElement

describe('CategoriesModal', () => {
  beforeEach(() => vi.unstubAllGlobals())

  it('says what uses a category, counting transactions and budgets', async () => {
    renderModal([category({ transactionCount: 12, budgetCount: 2 })])

    expect(await screen.findByText('12 transactions and 2 budgets')).toBeInTheDocument()
  })

  it('writes single uses in the singular and names only what is actually used', async () => {
    renderModal([
      category({ id: 'c1', name: 'Groceries', transactionCount: 1, budgetCount: 0 }),
      category({ id: 'c2', name: 'Travel', transactionCount: 0, budgetCount: 1 }),
    ])

    expect(await screen.findByText('1 transaction')).toBeInTheDocument()
    expect(screen.getByText('1 budget')).toBeInTheDocument()
  })

  it('says a category nothing points at is not used yet', async () => {
    renderModal([category()])

    expect(await screen.findByText('Not used yet')).toBeInTheDocument()
  })

  it('does not offer to delete a category that is in use, and explains why', async () => {
    renderModal([category({ transactionCount: 3 })])
    await screen.findByText('3 transactions')

    const deleteButton = within(rowOf('Groceries')).getByRole('button', { name: 'Delete Groceries' })
    expect(deleteButton).toBeDisabled()
    expect(deleteButton).toHaveAttribute('title', 'Used by 3 transactions, so it cannot be deleted')
  })

  it('filters the category list as the user types in the search box', async () => {
    const user = userEvent.setup()
    renderModal([
      category({ id: 'c1', name: 'Groceries' }),
      category({ id: 'c2', name: 'Travel' }),
      category({ id: 'c3', name: 'Transport' }),
      category({ id: 'c4', name: 'Rent' }),
    ])

    await screen.findByText('Groceries')
    expect(screen.getByText('Travel')).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox', { name: 'Filter categories' }), 'tr')

    expect(screen.getByText('Travel')).toBeInTheDocument()
    expect(screen.getByText('Transport')).toBeInTheDocument()
    expect(screen.queryByText('Groceries')).not.toBeInTheDocument()
    expect(screen.queryByText('Rent')).not.toBeInTheDocument()
  })

  it('still offers to delete a category nothing uses, and asks the server to remove it', async () => {
    const fetchMock = renderModal([category()])
    await screen.findByText('Not used yet')

    const deleteButton = within(rowOf('Groceries')).getByRole('button', { name: 'Delete Groceries' })
    expect(deleteButton).toBeEnabled()
    await userEvent.click(deleteButton)

    await vi.waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url, init]) => String(url).includes('/categories/c1') && init?.method === 'DELETE'),
      ).toBe(true),
    )
  })
})
