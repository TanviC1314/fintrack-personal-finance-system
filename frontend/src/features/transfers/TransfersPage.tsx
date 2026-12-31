import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { accountsApi } from '../../api/accounts'
import { describeError } from '../../api/client'
import { transfersApi } from '../../api/transfers'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useToast } from '../../components/ui/Toast'
import { downloadCsv, transfersToCsv } from '../../lib/csvExport'
import { currentMonth, formatDate, formatMoney, monthRange, shiftMonth } from '../../lib/format'
import { useFocusShortcut } from '../../lib/useFocusShortcut'
import { TransferForm } from './TransferForm'

const PAGE_SIZE = 10
const EXPORT_SIZE = 1000

const selectClasses =
  'rounded-lg border-0 bg-white py-1.5 pl-3 pr-8 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-inset focus:ring-brand-600'

export default function TransfersPage() {
  // The filters and the page live in the URL, so a filtered history can be linked to and survives Back.
  const [params, setParams] = useSearchParams()
  const accountId = params.get('accountId') ?? ''
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const q = params.get('q') ?? ''
  const page = Math.max(0, Number(params.get('page') ?? 0) || 0)
  const [exporting, setExporting] = useState(false)
  const toast = useToast()
  const accounts = useQuery({ queryKey: ['accounts', { includeArchived: true }], queryFn: () => accountsApi.list(true) })
  // The server reads from/to as inclusive bounds on the transfer's own date, so the dates are sent as written.
  const listFilter = {
    accountId: accountId || undefined,
    from: from || undefined,
    to: to || undefined,
    q: q || undefined,
  }
  const transfers = useQuery({
    queryKey: ['transfers', { page, accountId, from, to, q }],
    queryFn: () => transfersApi.list({ page, size: PAGE_SIZE, ...listFilter }),
    placeholderData: (previous) => previous,
  })
  const isFiltered = Boolean(accountId || from || to || q)

  /** Changing a filter starts again from the first page: page numbers do not carry over. */
  const setFilter = (patch: { accountId?: string; from?: string; to?: string; q?: string }) => {
    const next = { accountId, from, to, q, ...patch }
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(next)) {
      if (value) query.set(key, value)
    }
    setParams(query)
  }
  const filterByAccount = (next: string) => setFilter({ accountId: next })
  const clearFilters = () => setParams(new URLSearchParams())
  const filterByMonth = (month: string) => { const r = monthRange(month); setFilter({ from: r.from, to: r.to }) }
  const goToPage = (target: number) => {
    const query = new URLSearchParams(params)
    if (target === 0) query.delete('page')
    else query.set('page', String(target))
    setParams(query)
  }

  // The box keeps its own text so typing is instant; the URL (and so the API call) follows after a pause.
  const searchRef = useRef<HTMLInputElement>(null)
  useFocusShortcut(searchRef, '/')
  const [text, setText] = useState(q)
  const [seenQ, setSeenQ] = useState(q)
  if (seenQ !== q) {
    // The URL changed from elsewhere (for example Clear filters): show what it now says.
    setSeenQ(q)
    setText(q)
  }
  useEffect(() => {
    if (text === q) return
    const timer = setTimeout(() => setFilter({ q: text }), 300)
    return () => clearTimeout(timer)
    // setFilter is rebuilt every render; only a change in the typed text or the URL should reschedule.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, q])

  const active = (accounts.data ?? []).filter((a) => a.status === 'ACTIVE')
  const account = (id: string) => accounts.data?.find((a) => a.id === id)

  async function handleExport() {
    setExporting(true)
    try {
      const all = await transfersApi.list({ page: 0, size: EXPORT_SIZE, ...listFilter })
      const csv = transfersToCsv(all.content, accounts.data ?? [])
      downloadCsv(csv, `transfers-${new Date().toISOString().slice(0, 10)}.csv`)
    } catch (error) {
      toast.error(describeError(error))
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Transfers"
        subtitle="Move money between your own accounts."
        actions={
          transfers.data && transfers.data.totalElements > 0 ? (
            <Button variant="secondary" loading={exporting} onClick={() => void handleExport()} aria-label="Export transfers as CSV">
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV
            </Button>
          ) : undefined
        }
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="New transfer" className="lg:col-span-2 lg:self-start">
          {accounts.isPending ? (
            <Skeleton className="h-64 w-full" />
          ) : accounts.isError ? (
            <ErrorState error={accounts.error} onRetry={() => accounts.refetch()} />
          ) : active.length < 2 ? (
            <EmptyState
              title="You need two accounts"
              message="A transfer moves money from one of your accounts to another."
              action={
                <Link to="/accounts">
                  <Button>Go to accounts</Button>
                </Link>
              }
            />
          ) : (
            <TransferForm accounts={active} />
          )}
        </Card>

        <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 lg:col-span-3" aria-label="Transfer history">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-800">
              History
              {transfers.isSuccess && transfers.data.totalElements > 0 && (
                <span className="ml-2 text-xs font-normal text-slate-400">
                  {transfers.data.totalElements} {transfers.data.totalElements === 1 ? 'transfer' : 'transfers'}
                </span>
              )}
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={searchRef}
                type="search"
                maxLength={255}
                placeholder="Search description"
                aria-label="Search transfer description"
                className={selectClasses}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <Button variant="ghost" onClick={() => filterByMonth(currentMonth())}>This month</Button>
              <Button variant="ghost" onClick={() => filterByMonth(shiftMonth(currentMonth(), -1))}>Last month</Button>
              {(accounts.data?.length ?? 0) > 1 && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  Account
                  <select className={selectClasses} value={accountId} onChange={(e) => filterByAccount(e.target.value)}>
                    <option value="">All accounts</option>
                    {accounts.data?.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                From
                <input
                  type="date"
                  aria-label="Transfers from date"
                  className={selectClasses}
                  value={from}
                  max={to || undefined}
                  onChange={(e) => setFilter({ from: e.target.value })}
                />
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                To
                <input
                  type="date"
                  aria-label="Transfers to date"
                  className={selectClasses}
                  value={to}
                  min={from || undefined}
                  onChange={(e) => setFilter({ to: e.target.value })}
                />
              </label>
              {isFiltered && (
                <Button variant="ghost" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          </header>
          {transfers.isPending ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : transfers.isError ? (
            <ErrorState error={transfers.error} onRetry={() => transfers.refetch()} />
          ) : transfers.data.totalElements === 0 ? (
            isFiltered ? (
              <EmptyState
                title={q || from || to ? 'No transfers match these filters' : 'No transfers for this account'}
                message={
                  q
                    ? 'No transfer says that. A transfer with no description is never matched by a search.'
                    : from || to
                      ? 'Nothing moved between these dates. Try widening the range.'
                      : 'Nothing has moved in or out of it yet.'
                }
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Show all transfers
                  </Button>
                }
              />
            ) : (
              <EmptyState title="No transfers yet" message="Transfers you make will be listed here." />
            )
          ) : (
            <>
              <ul className="divide-y divide-slate-100">
                {transfers.data.content.map((t) => {
                  const from = account(t.sourceAccountId)
                  const to = account(t.destinationAccountId)
                  return (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 font-medium text-slate-800">
                          <span>{from?.name ?? 'Unknown'}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-label="to" />
                          <span>{to?.name ?? 'Unknown'}</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(t.transferDate)}
                          {t.description ? ` · ${t.description}` : ''}
                        </p>
                      </div>
                      <p className="font-medium tabular-nums text-slate-900">{formatMoney(t.amount, from?.currency)}</p>
                    </li>
                  )
                })}
              </ul>
              <Pagination page={transfers.data.page} totalPages={transfers.data.totalPages} totalElements={transfers.data.totalElements} noun="transfer" onPageChange={goToPage} />
            </>
          )}
        </section>
      </div>
    </>
  )
}
