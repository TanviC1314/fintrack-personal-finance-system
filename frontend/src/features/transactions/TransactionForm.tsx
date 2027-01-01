import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { budgetsApi } from '../../api/budgets'
import { categoriesApi } from '../../api/categories'
import { ApiError, describeError } from '../../api/client'
import { transactionsApi } from '../../api/transactions'
import type { Account, Category, Transaction } from '../../api/types'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { SelectField, TextField } from '../../components/ui/Field'
import { useToast } from '../../components/ui/Toast'
import { budgetImpact, type BudgetImpact } from '../../lib/budgetImpact'
import { formatMoney } from '../../lib/format'
import { lastAccount } from '../../lib/lastAccount'
import { parseMoney } from '../../lib/money'
import { useRefreshMoneyData } from '../../lib/useRefreshMoneyData'
import { NEW_CATEGORY, latestAllowedDate, todayIso, transactionSchema, type TransactionFormValues } from './schemas'

/** An id is only worth filling in while the account or category it names is still one of the user's own. */
function stillThere(options: { id: string }[], id: string | null | undefined): string | undefined {
  return id && options.some((option) => option.id === id) ? id : undefined
}

/** The datalist the description field reads its suggestions from. */
const DESCRIPTION_OPTIONS = 'tx-description-options'

/**
 * The budget line shown under the category, in plain words: where the budget stands now, and then what
 * this entry would do to it once an amount has been typed.
 */
function describeBudget(impact: BudgetImpact): string {
  const { categoryName: name, currency, amount, remainingBefore, remainingAfter } = impact
  const standing =
    remainingBefore < 0
      ? `${name}: ${formatMoney(-remainingBefore, currency)} over the ${formatMoney(amount, currency)} budget for this month.`
      : `${name}: ${formatMoney(remainingBefore, currency)} left of ${formatMoney(amount, currency)} this month.`
  if (remainingAfter === null) return standing
  return remainingAfter < 0
    ? `${standing} This one takes it ${formatMoney(-remainingAfter, currency)} over.`
    : `${standing} This one leaves ${formatMoney(remainingAfter, currency)}.`
}

interface Props {
  accounts: Account[]
  categories: Category[]
  /** When given, the form edits this transaction; its type and account cannot change. */
  transaction?: Transaction
  /**
   * When given (and nothing is being edited), the form opens as a copy of this transaction: the same
   * type, account, amount, category and wording, but dated today, because a copy is a new entry and
   * not the old one moved. An account or category the user no longer has is left for them to choose.
   */
  template?: Transaction
  onDone: () => void
  onCancel: () => void
}

export function TransactionForm({ accounts, categories, transaction, template, onDone, onCancel }: Props) {
  const toast = useToast()
  const refresh = useRefreshMoneyData()
  const editing = transaction !== undefined
  // What the fields start from: the transaction being edited, or the one being copied.
  const source = transaction ?? (editing ? undefined : template)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: source ? (source.type === 'INCOME' ? 'INCOME' : 'EXPENSE') : 'EXPENSE',
      accountId: transaction?.accountId ?? stillThere(accounts, template?.accountId) ?? lastAccount.pick(accounts),
      amount: source ? String(source.amount) : '',
      // a copy is a new entry, so it starts today rather than on the day the original was recorded
      transactionDate: transaction?.transactionDate ?? todayIso(),
      categoryId: transaction?.categoryId ?? stillThere(categories, template?.categoryId) ?? '',
      newCategory: '',
      description: source?.description ?? '',
    },
  })

  // What this user has written before, offered as you type. An empty or failed answer simply means no
  // suggestions: the field stays a plain text field, so a description can always be typed by hand.
  const pastDescriptions = useQuery({
    queryKey: ['transactions', 'descriptions'],
    queryFn: () => transactionsApi.descriptions(),
    staleTime: 60_000,
  })
  const suggestions = pastDescriptions.data ?? []

  const selectedCategory = useWatch({ control, name: 'categoryId' })
  const selectedAccountId = useWatch({ control, name: 'accountId' })
  const selectedAccount = accounts.find((a) => a.id === selectedAccountId)

  // Where the category's budget stands, so money out can be weighed against the limit while it is written.
  // Income is not budgeted, and a brand-new category cannot have a budget yet, so neither asks.
  const typedAmount = useWatch({ control, name: 'amount' }) ?? ''
  const typedDate = useWatch({ control, name: 'transactionDate' }) ?? ''
  const watchedType = useWatch({ control, name: 'type' })
  const expenseAccount = editing ? accounts.find((a) => a.id === transaction.accountId) : selectedAccount
  const isExpense = editing ? transaction.type === 'EXPENSE' : watchedType === 'EXPENSE'
  const budgetMonth = /^\d{4}-\d{2}-\d{2}$/.test(typedDate) ? typedDate.slice(0, 7) : ''
  const asksForBudget =
    isExpense && budgetMonth !== '' && expenseAccount !== undefined && selectedCategory !== '' && selectedCategory !== NEW_CATEGORY
  const monthBudgets = useQuery({
    queryKey: ['budgets', budgetMonth, false, expenseAccount?.currency],
    queryFn: () => budgetsApi.list(budgetMonth, false, expenseAccount?.currency),
    enabled: asksForBudget,
    staleTime: 60_000,
  })
  // A failed or empty answer simply means no line: the form never blocks on it.
  const impact = asksForBudget
    ? budgetImpact(monthBudgets.data ?? [], {
        categoryId: selectedCategory,
        currency: expenseAccount?.currency,
        month: budgetMonth,
        amount: typedAmount,
        // The server's `spent` already counts the expense being edited, so only the change counts again.
        alreadyCounted: editing && transaction.type === 'EXPENSE' ? transaction.amount : undefined,
      })
    : null

  const save = useMutation({
    mutationFn: async (values: TransactionFormValues) => {
      // A brand-new category is created first so the transaction can point at its id.
      const categoryId =
        values.categoryId === NEW_CATEGORY
          ? (await categoriesApi.create(values.newCategory)).id
          : values.categoryId || null
      const description = values.description || null
      const amount = parseMoney(values.amount)
      if (transaction) {
        return transactionsApi.update(transaction.id, {
          amount,
          categoryId,
          description,
          transactionDate: values.transactionDate,
        })
      }
      return transactionsApi.create({
        accountId: values.accountId,
        type: values.type,
        amount,
        categoryId,
        description,
        transactionDate: values.transactionDate,
      })
    },
    onSuccess: async (_saved, values) => {
      if (!editing) lastAccount.set(values.accountId)
      await refresh()
      toast.success(editing ? 'Transaction updated' : 'Transaction added')
      onDone()
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 422) {
        setError('amount', { message: error.message })
      } else if (error instanceof ApiError && error.status === 409 && error.title.toLowerCase().includes('conflict')) {
        setError('newCategory', { message: error.message })
      } else if (error instanceof ApiError && error.fieldErrors.length > 0) {
        for (const { field, message } of error.fieldErrors) {
          if (field === 'amount' || field === 'description' || field === 'transactionDate') setError(field, { message })
        }
      } else {
        setFormError(describeError(error))
      }
    },
  })

  return (
    <form
      onSubmit={handleSubmit((values) => {
        setFormError(null)
        save.mutate(values)
      })}
      noValidate
      className="space-y-4"
    >
      {formError && <Alert>{formError}</Alert>}

      {editing ? (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          {transaction.type === 'INCOME' ? 'Income' : 'Expense'} on{' '}
          <span className="font-medium">{accounts.find((a) => a.id === transaction.accountId)?.name ?? 'this account'}</span>. The type and
          account cannot be changed; reverse the transaction and add a new one instead.
        </p>
      ) : (
        <>
          <fieldset>
            <legend className="mb-1 block text-sm font-medium text-slate-700">Type</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['EXPENSE', 'INCOME'] as const).map((type) => (
                <label key={type} className="cursor-pointer">
                  <input type="radio" value={type} className="peer sr-only" {...register('type')} />
                  <span className="block rounded-lg px-3 py-2 text-center text-sm font-medium text-slate-600 ring-1 ring-inset ring-slate-300 peer-checked:bg-brand-50 peer-checked:text-brand-800 peer-checked:ring-2 peer-checked:ring-brand-600 peer-focus-visible:outline-2 peer-focus-visible:outline-brand-600">
                    {type === 'EXPENSE' ? 'Expense' : 'Income'}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <SelectField
            id="tx-account"
            label="Account"
            error={errors.accountId?.message}
            hint={selectedAccount ? `Balance: ${formatMoney(selectedAccount.currentBalance, selectedAccount.currency)}` : undefined}
            {...register('accountId')}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </SelectField>
        </>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="tx-amount" label="Amount" inputMode="decimal" placeholder="0.00" error={errors.amount?.message} {...register('amount')} />
        <TextField id="tx-date" label="Date" type="date" max={latestAllowedDate()} error={errors.transactionDate?.message} {...register('transactionDate')} />
      </div>

      <SelectField id="tx-category" label="Category" error={errors.categoryId?.message} {...register('categoryId')}>
        <option value="">No category</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
        <option value={NEW_CATEGORY}>+ New category…</option>
      </SelectField>
      {selectedCategory === NEW_CATEGORY && (
        <TextField id="tx-new-category" label="New category name" placeholder="e.g. Groceries" error={errors.newCategory?.message} {...register('newCategory')} />
      )}
      {impact && (
        <p
          className={`-mt-2 text-xs ${
            (impact.remainingAfter ?? impact.remainingBefore) < 0 ? 'font-medium text-amber-700' : 'text-slate-500'
          }`}
        >
          {describeBudget(impact)}
        </p>
      )}

      <TextField
        id="tx-description"
        label="Description"
        placeholder="Optional"
        hint={suggestions.length > 0 ? 'Start typing to pick one you have used before' : undefined}
        list={suggestions.length > 0 ? DESCRIPTION_OPTIONS : undefined}
        autoComplete="off"
        error={errors.description?.message}
        {...register('description')}
      />
      {suggestions.length > 0 && (
        <datalist id={DESCRIPTION_OPTIONS}>
          {suggestions.map((text) => (
            <option key={text} value={text} />
          ))}
        </datalist>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {editing ? 'Save changes' : 'Add transaction'}
        </Button>
      </div>
    </form>
  )
}
