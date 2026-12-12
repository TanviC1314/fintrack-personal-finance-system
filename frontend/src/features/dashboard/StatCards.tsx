import { ArrowDownRight, ArrowUpRight, PiggyBank, TrendingDown, TrendingUp, Wallet, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { DashboardSummary } from '../../api/types'
import { Skeleton } from '../../components/ui/States'
import { formatMoney } from '../../lib/format'

export interface PreviousMonthFigures {
  income: number
  expenses: number
  savings: number
}

interface DeltaProps {
  current: number
  previous: number
  /** When true, an increase is shown in red (bad), a decrease in green (good). */
  invertedSign?: boolean
}

function Delta({ current, previous, invertedSign = false }: DeltaProps) {
  if (previous === 0) return null
  const pct = Math.round(((current - previous) / Math.abs(previous)) * 100)
  if (pct === 0) return <span className="mt-1 text-xs text-slate-400">No change from last month</span>
  const up = pct > 0
  const positive = invertedSign ? !up : up
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${positive ? 'text-emerald-600' : 'text-rose-600'}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {up ? '+' : ''}{pct}% vs last month
    </span>
  )
}

interface StatProps {
  label: string
  value: string
  icon: LucideIcon
  tone: string
  caption?: string
  delta?: ReactNode
}

function Stat({ label, value, icon: Icon, tone, caption, delta }: StatProps) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`rounded-lg p-2 ${tone}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
      {delta ?? (caption && <p className="mt-1 text-xs text-slate-500">{caption}</p>)}
    </div>
  )
}

export function StatCards({ summary, previousMonth }: { summary: DashboardSummary | undefined; previousMonth?: PreviousMonthFigures }) {
  if (!summary) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Loading totals">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 h-8 w-32" />
          </div>
        ))}
      </div>
    )
  }

  const money = (value: number) => formatMoney(value, summary.currency)
  const saved = summary.monthlySavings >= 0
  const savingsRate =
    summary.monthlyIncome > 0 && summary.monthlySavings >= 0
      ? Math.round((summary.monthlySavings / summary.monthlyIncome) * 100)
      : null
  const savingsRateNode =
    savingsRate !== null ? (
      <span className="mt-1 block text-xs text-slate-500">{savingsRate}% of income saved</span>
    ) : null
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Total balance" value={money(summary.totalBalance)} icon={Wallet} tone="bg-brand-50 text-brand-700" caption="Across your active accounts" />
      <Stat
        label="Income"
        value={money(summary.monthlyIncome)}
        icon={ArrowUpRight}
        tone="bg-emerald-50 text-emerald-700"
        caption="This month"
        delta={previousMonth && <Delta current={summary.monthlyIncome} previous={previousMonth.income} />}
      />
      <Stat
        label="Expenses"
        value={money(summary.monthlyExpenses)}
        icon={ArrowDownRight}
        tone="bg-rose-50 text-rose-700"
        caption="This month"
        delta={previousMonth && <Delta current={summary.monthlyExpenses} previous={previousMonth.expenses} invertedSign />}
      />
      <Stat
        label="Savings"
        value={money(summary.monthlySavings)}
        icon={PiggyBank}
        tone={saved ? 'bg-sky-50 text-sky-700' : 'bg-amber-50 text-amber-700'}
        caption={saved ? 'Income minus expenses' : 'You spent more than you earned'}
        delta={
          previousMonth || savingsRateNode
            ? (
              <>
                {previousMonth && <Delta current={summary.monthlySavings} previous={previousMonth.savings} />}
                {savingsRateNode}
              </>
            )
            : undefined
        }
      />
    </div>
  )
}
