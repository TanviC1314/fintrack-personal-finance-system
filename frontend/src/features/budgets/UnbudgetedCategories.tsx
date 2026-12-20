import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { dashboardApi } from '../../api/dashboard'
import type { Budget, Category } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { formatMonth, formatMoney } from '../../lib/format'
import { unbudgetedCategories, type UnbudgetedCategory } from '../../lib/unbudgeted'

/**
 * Spending the month has no budget for. The figures are the server's own per-category sums for the same
 * month and currency as the budget list, so the card can only ever name a category the user really spent
 * on. It renders nothing while loading, when the call fails, or when nothing is left over: a page of
 * budgets should not grow an empty box or an error for a hint.
 */
export function UnbudgetedCategories({
  month,
  currency,
  budgets,
  categories,
  onCreate,
}: {
  month: string
  currency: string
  budgets: Budget[]
  categories: Category[]
  onCreate: (category: UnbudgetedCategory, currency: string) => void
}) {
  const spending = useQuery({
    queryKey: ['dashboard', 'categories', month, currency],
    queryFn: () => dashboardApi.categories(month, currency),
  })

  if (!spending.isSuccess) return null
  const reportCurrency = spending.data.currency ?? currency
  const missing = unbudgetedCategories(
    spending.data.categories,
    budgets,
    categories.map((c) => c.id),
  )
  if (missing.length === 0) return null

  return (
    <Card title="Spending with no budget" className="mt-6">
      <p className="text-sm text-slate-600">
        You spent on these in {formatMonth(month)} without a limit set for them.
      </p>
      <ul className="mt-4 divide-y divide-slate-100">
        {missing.map((entry) => (
          <li key={entry.categoryId} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-medium text-slate-900">{entry.categoryName}</p>
              <p className="text-sm text-slate-600">{formatMoney(entry.amount, reportCurrency)} spent</p>
            </div>
            <Button variant="secondary" onClick={() => onCreate(entry, reportCurrency)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Set a budget
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
