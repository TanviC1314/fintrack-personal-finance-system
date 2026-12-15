import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { budgetsApi } from '../../api/budgets'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { budgetTotals } from '../../lib/budgetTotals'
import { formatMoney } from '../../lib/format'

/** How much of this month's budgets is already spent, as one figure across every category. */
export function BudgetSummary({ month, currency }: { month: string; currency?: string | null }) {
  const budgets = useQuery({ queryKey: ['budgets', month], queryFn: () => budgetsApi.list(month) })

  if (budgets.isPending) return <Skeleton className="h-24" aria-label="Loading budget summary" />
  if (budgets.isError) return <ErrorState error={budgets.error} onRetry={() => budgets.refetch()} />

  const totals = budgetTotals(budgets.data, currency)
  if (!totals) {
    return (
      <EmptyState
        title="No budgets this month"
        message="Set a budget for a category to see how much of it is left."
        action={
          <Link to="/budgets" className="text-sm font-medium text-brand-700 hover:underline">
            Go to budgets
          </Link>
        }
      />
    )
  }

  const money = (value: number) => formatMoney(value, currency ?? budgets.data[0]?.currency)
  const over = totals.remaining < 0
  const warning = !over && totals.percent >= 80

  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-600">
        <span className="text-lg font-semibold text-slate-900">{money(totals.spent)}</span> of {money(totals.budgeted)} budgeted
      </p>
      <div
        role="progressbar"
        aria-label="Budgets used this month"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(totals.percent, 100)}
        aria-valuetext={`${totals.percent}% used`}
        className="h-2 overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className={`h-full rounded-full ${over ? 'bg-red-500' : warning ? 'bg-amber-500' : 'bg-brand-600'}`}
          style={{ width: `${Math.min(totals.percent, 100)}%` }}
        />
      </div>
      <p className={`text-xs ${over ? 'font-medium text-red-700' : warning ? 'font-medium text-amber-700' : 'text-slate-500'}`}>
        {totals.percent}% used ·{' '}
        {over ? `${money(Math.abs(totals.remaining))} over budget` : `${money(totals.remaining)} left`}
      </p>
      <p className="text-xs text-slate-500">
        <span>{totals.count === 1 ? '1 budget' : `${totals.count} budgets`}</span>
        {totals.overCount > 0 && (
          <>
            {' · '}
            <span className="font-medium text-red-700">{totals.overCount === 1 ? '1 over' : `${totals.overCount} over`}</span>
          </>
        )}
        {' · '}
        <Link to="/budgets" className="font-medium text-brand-700 hover:underline">
          See budgets
        </Link>
      </p>
    </div>
  )
}
