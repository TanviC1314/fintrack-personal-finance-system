import { request } from './client'
import type { Page, Transaction, TransactionSummary, TransactionType } from './types'

export interface TransactionFilters {
  accountId?: string
  type?: TransactionType
  categoryId?: string
  uncategorized?: boolean
  from?: string
  to?: string
  includeReversed?: boolean
  q?: string
  /** Inclusive bounds on the amount, sent as written so the server compares exact decimals. */
  minAmount?: string
  maxAmount?: string
  page?: number
  size?: number
  sort?: string
}

export interface CreateTransactionInput {
  accountId: string
  type: 'INCOME' | 'EXPENSE'
  amount: number
  categoryId: string | null
  description: string | null
  transactionDate: string
}

export type UpdateTransactionInput = Omit<CreateTransactionInput, 'accountId' | 'type'>

/** The summary covers everything a search matches, so paging and sorting do not apply to it. */
export type TransactionSummaryFilters = Omit<TransactionFilters, 'page' | 'size' | 'sort'>

export const transactionsApi = {
  list: (filters: TransactionFilters) =>
    request<Page<Transaction>>('/transactions', { query: { ...filters } }),
  summary: (filters: TransactionSummaryFilters) =>
    request<TransactionSummary>('/transactions/summary', { query: { ...filters } }),
  /** One transaction of the caller's own; another user's id answers 404, as everywhere else. */
  get: (id: string) => request<Transaction>(`/transactions/${id}`),
  /** Descriptions the signed-in user has written before, most recently used first. */
  descriptions: (limit?: number) => request<string[]>('/transactions/descriptions', { query: { limit } }),
  create: (body: CreateTransactionInput) => request<Transaction>('/transactions', { method: 'POST', body }),
  update: (id: string, body: UpdateTransactionInput) =>
    request<Transaction>(`/transactions/${id}`, { method: 'PUT', body }),
  reverse: (id: string) => request<void>(`/transactions/${id}`, { method: 'DELETE' }),
}
