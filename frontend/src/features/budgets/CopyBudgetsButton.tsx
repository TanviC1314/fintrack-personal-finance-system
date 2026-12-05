import { useMutation, useQuery } from '@tanstack/react-query'
import { Copy } from 'lucide-react'
import { budgetsApi } from '../../api/budgets'
import { describeError } from '../../api/client'
import { Button } from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'
import { formatMonth, shiftMonth } from '../../lib/format'
import { useRefreshMoneyData } from '../../lib/useRefreshMoneyData'

/** Offers to repeat last month's limits. Renders nothing unless the month before actually has budgets. */
export function CopyBudgetsButton({ month }: { month: string }) {
  const toast = useToast()
  const refresh = useRefreshMoneyData()
  const previousMonth = shiftMonth(month, -1)
  const previous = useQuery({ queryKey: ['budgets', previousMonth, false], queryFn: () => budgetsApi.list(previousMonth) })

  const copy = useMutation({
    mutationFn: () => budgetsApi.copyFromPreviousMonth(month),
    onSuccess: async (created) => {
      await refresh()
      toast.success(`Copied ${created.length} ${created.length === 1 ? 'budget' : 'budgets'} from ${formatMonth(previousMonth)}`)
    },
    onError: (error) => toast.error(describeError(error)),
  })

  if (!previous.data?.length) return null

  return (
    <Button variant="secondary" loading={copy.isPending} onClick={() => copy.mutate()}>
      <Copy className="h-4 w-4" aria-hidden="true" />
      Copy from {formatMonth(previousMonth)}
    </Button>
  )
}
