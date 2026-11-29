import { useQuery } from '@tanstack/react-query'
import { transactionsApi } from '../../api/transactions'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { formatDate, formatMoney } from '../../lib/format'

function monthBounds(month: string): { from: string; to: string } {
  const from = `${month}-01`
  const [year, m] = month.split('-').map(Number)
  const lastDay = new Date(year, m, 0).getDate()
  const to = `${month}-${String(lastDay).padStart(2, '0')}`
  return { from, to }
}

export function TopExpenses({ month, currency }: { month: string; currency?: string | null }) {
  const { from, to } = monthBounds(month)
  const expenses = useQuery({
    queryKey: ['dashboard', 'top-expenses', month, currency],
    queryFn: () => transactionsApi.list({ type: 'EXPENSE', from, to, sort: 'amount,desc', size: 5, includeReversed: false }),
  })

  if (expenses.isPending) return <Skeleton className="h-32" aria-label="Loading top expenses" />
  if (expenses.isError) return <ErrorState error={expenses.error} onRetry={() => expenses.refetch()} />
  if (expenses.data.content.length === 0) return <EmptyState title="No expenses this month" />

  return (
    <ul className="-mx-5 -my-5 divide-y divide-slate-100">
      {expenses.data.content.map((t) => (
        <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-800">{t.description ?? t.categoryName ?? '—'}</p>
            <p className="text-xs text-slate-500">
              {t.categoryName && t.description ? `${t.categoryName} · ` : ''}
              {formatDate(t.transactionDate)}
            </p>
          </div>
          <p className="shrink-0 text-sm font-semibold text-rose-600">−{formatMoney(t.amount, currency)}</p>
        </li>
      ))}
    </ul>
  )
}
