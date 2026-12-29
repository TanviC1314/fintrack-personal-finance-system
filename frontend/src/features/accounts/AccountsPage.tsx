import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { accountsApi } from '../../api/accounts'
import { describeError } from '../../api/client'
import type { Account } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PageHeader } from '../../components/ui/PageHeader'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useToast } from '../../components/ui/Toast'
import { formatMoney, formatMonth } from '../../lib/format'
import { CreateAccountModal, RenameAccountModal } from './AccountModals'
import { Sparkline } from './Sparkline'
import { ACCOUNT_TYPES } from './schemas'

const typeLabel = (type: Account['type']) => ACCOUNT_TYPES.find((t) => t.value === type)?.label ?? type

function AccountSparkline({ accountId }: { accountId: string }) {
  const history = useQuery({
    queryKey: ['account-history', accountId],
    queryFn: () => accountsApi.balanceHistory(accountId, 30),
    staleTime: 5 * 60_000,
  })
  if (!history.data || history.data.points.length < 2) return null
  return <Sparkline values={history.data.points.map((p) => p.balance)} />
}

function AccountRow({ account, onRename, onArchive }: { account: Account; onRename: () => void; onArchive: () => void }) {
  const archived = account.status === 'ARCHIVED'
  const hasBalance = account.currentBalance !== 0
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="min-w-0">
        {archived ? (
          <p className="truncate font-medium text-slate-400">{account.name}</p>
        ) : (
          <Link
            to={`/transactions?accountId=${account.id}`}
            className="truncate font-medium text-slate-900 hover:text-brand-700 hover:underline"
          >
            {account.name}
          </Link>
        )}
        <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
          <span>{typeLabel(account.type)}</span>
          <span aria-hidden="true">·</span>
          <span>{account.currency}</span>
          <span aria-hidden="true">·</span>
          <span>opened {formatMonth(account.createdAt.slice(0, 7))}</span>
          {archived && <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">Archived</span>}
        </p>
      </div>
      <div className="flex items-center gap-4">
        {!archived && <AccountSparkline accountId={account.id} />}
        <div className="text-right">
          <p className={`text-lg font-semibold tabular-nums ${archived ? 'text-slate-400' : 'text-slate-900'}`}>
            {formatMoney(account.currentBalance, account.currency)}
          </p>
          {!archived && account.currentBalance !== account.openingBalance && (
            <p
              className={`text-xs tabular-nums ${account.currentBalance > account.openingBalance ? 'text-emerald-600' : 'text-red-600'}`}
              aria-label={`${account.currentBalance > account.openingBalance ? 'Up' : 'Down'} ${formatMoney(Math.abs(account.currentBalance - account.openingBalance), account.currency)} from opening`}
            >
              {account.currentBalance > account.openingBalance ? '+' : ''}
              {formatMoney(account.currentBalance - account.openingBalance, account.currency)}
            </p>
          )}
        </div>
        {!archived && (
          <div className="flex gap-1">
            <Button variant="ghost" aria-label={`Rename ${account.name}`} onClick={onRename}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              aria-label={`Archive ${account.name}`}
              disabled={hasBalance}
              title={hasBalance ? 'Move or spend the remaining balance before archiving' : 'Archive this account'}
              onClick={onArchive}
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </li>
  )
}

function AccountTotals({ accounts }: { accounts: Account[] }) {
  const active = accounts.filter((a) => a.status === 'ACTIVE')
  if (active.length === 0) return null
  const byCurrency = new Map<string, number>()
  for (const a of active) byCurrency.set(a.currency, (byCurrency.get(a.currency) ?? 0) + a.currentBalance)
  return (
    <div className="border-t border-slate-100 px-5 pb-4 pt-3 text-sm text-slate-500">
      <span className="font-medium text-slate-700">Net total</span>
      {Array.from(byCurrency).map(([currency, total]) => (
        <span key={currency} className="ml-3 tabular-nums text-slate-900">
          {formatMoney(total, currency)}
        </span>
      ))}
    </div>
  )
}

export default function AccountsPage() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [showArchived, setShowArchived] = useState(false)
  const [creating, setCreating] = useState(false)
  const [renaming, setRenaming] = useState<Account | null>(null)
  const [archiving, setArchiving] = useState<Account | null>(null)

  const accounts = useQuery({
    queryKey: ['accounts', { includeArchived: showArchived }],
    queryFn: () => accountsApi.list(showArchived),
  })

  const archive = useMutation({
    mutationFn: (account: Account) => accountsApi.archive(account.id),
    onSuccess: async (_, account) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ])
      toast.success(`Account "${account.name}" archived`)
      setArchiving(null)
    },
    onError: (error) => {
      toast.error(describeError(error))
      setArchiving(null)
    },
  })

  return (
    <>
      <PageHeader
        title="Accounts"
        subtitle="Where your money is kept."
        actions={
          <>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600" />
              Show archived
            </label>
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New account
            </Button>
          </>
        }
      />

      <Card>
        {accounts.isPending ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading accounts">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : accounts.isError ? (
          <ErrorState error={accounts.error} onRetry={() => accounts.refetch()} />
        ) : accounts.data.length === 0 ? (
          <EmptyState
            title="No accounts yet"
            message="Create your first account to start recording income and spending."
            action={<Button onClick={() => setCreating(true)}>Create an account</Button>}
          />
        ) : (
          <>
            <ul className="-my-4 divide-y divide-slate-100">
              {accounts.data.map((account) => (
                <AccountRow key={account.id} account={account} onRename={() => setRenaming(account)} onArchive={() => setArchiving(account)} />
              ))}
            </ul>
            <AccountTotals accounts={accounts.data} />
          </>
        )}
      </Card>

      {creating && <CreateAccountModal onClose={() => setCreating(false)} />}
      {renaming && <RenameAccountModal account={renaming} onClose={() => setRenaming(null)} />}
      {archiving && (
        <ConfirmDialog
          title="Archive account"
          message={`"${archiving.name}" will be hidden from your accounts and can no longer receive transactions. Its history is kept.`}
          confirmLabel="Archive"
          loading={archive.isPending}
          onConfirm={() => archive.mutate(archiving)}
          onCancel={() => setArchiving(null)}
        />
      )}
    </>
  )
}
