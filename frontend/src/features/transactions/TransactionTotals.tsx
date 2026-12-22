import type { TransactionSummary } from '../../api/types'
import { formatMoney } from '../../lib/format'

/**
 * What the current filters add up to, across every page and not only the one on screen. Each currency is
 * totalled on its own, because amounts in different currencies cannot be added together.
 */
export function TransactionTotals({ summary, count }: { summary: TransactionSummary; count?: number }) {
  if (summary.totals.length === 0) return null
  return (
    <div className="border-b border-slate-100 bg-slate-50/60 px-5 py-3" data-testid="transaction-totals">
      <dl className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {summary.totals.map((total) => (
            <div key={total.currency} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {summary.totals.length > 1 && (
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{total.currency}</span>
              )}
              <div className="flex items-center gap-2">
                <dt className="text-slate-500">In</dt>
                <dd className="font-medium tabular-nums text-emerald-700">{formatMoney(total.moneyIn, total.currency)}</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="text-slate-500">Out</dt>
                <dd className="font-medium tabular-nums text-rose-700">{formatMoney(total.moneyOut, total.currency)}</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="text-slate-500">Net</dt>
                <dd className={`font-semibold tabular-nums ${total.net < 0 ? 'text-rose-700' : 'text-slate-900'}`}>
                  {formatMoney(total.net, total.currency)}
                </dd>
              </div>
            </div>
          ))}
        </div>
        {count !== undefined && (
          <span className="text-xs text-slate-400">{count} {count === 1 ? 'transaction' : 'transactions'}</span>
        )}
      </dl>
    </div>
  )
}
