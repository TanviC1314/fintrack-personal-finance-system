import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { accountsApi } from '../../api/accounts'
import { categoriesApi } from '../../api/categories'
import { transactionsApi } from '../../api/transactions'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { TransactionForm } from './TransactionForm'

export default function AddTransactionPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // ?duplicate=<id> opens the form as a copy of one of the user's own transactions. The id is only a
  // starting point: the server still decides whether this caller may read it, and answers 404 if not.
  const duplicateOf = params.get('duplicate')
  const accounts = useQuery({ queryKey: ['accounts', { includeArchived: false }], queryFn: () => accountsApi.list() })
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => categoriesApi.list() })
  const original = useQuery({
    queryKey: ['transactions', duplicateOf],
    queryFn: () => transactionsApi.get(duplicateOf!),
    enabled: duplicateOf !== null,
    retry: false,
  })
  // Only money in or out can be copied: a transfer leg belongs to its transfer.
  const template =
    original.data && (original.data.type === 'INCOME' || original.data.type === 'EXPENSE') ? original.data : undefined

  return (
    <>
      <PageHeader
        title={duplicateOf ? 'Copy transaction' : 'Add transaction'}
        subtitle={
          duplicateOf
            ? 'The same entry again, dated today. Change anything before saving it.'
            : 'Record money coming in or going out.'
        }
      />
      <Card className="max-w-2xl">
        {duplicateOf && (original.isError || (original.isSuccess && template === undefined)) && (
          <div className="mb-4">
            <Alert>That transaction could not be copied, so the form starts empty.</Alert>
          </div>
        )}
        {accounts.isPending || categories.isPending || (duplicateOf !== null && original.isPending) ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading form">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : accounts.isError || categories.isError ? (
          <ErrorState
            error={accounts.error ?? categories.error}
            onRetry={() => {
              void accounts.refetch()
              void categories.refetch()
            }}
          />
        ) : accounts.data.length === 0 ? (
          <EmptyState
            title="Create an account first"
            message="Transactions belong to an account, and you do not have one yet."
            action={
              <Link to="/accounts">
                <Button>Go to accounts</Button>
              </Link>
            }
          />
        ) : (
          <TransactionForm
            accounts={accounts.data}
            categories={categories.data}
            template={template}
            onDone={() => navigate('/transactions')}
            onCancel={() => navigate(-1)}
          />
        )}
      </Card>
    </>
  )
}
