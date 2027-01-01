import { request } from './client'
import type { Budget } from './types'

export interface CreateBudgetInput {
  categoryId: string
  month: string
  currency: string
  amount: number
}

export const budgetsApi = {
  /** Budgets for one month. Pass a currency to get only the budgets kept in that currency. */
  list: (month: string, exceededOnly = false, currency?: string) =>
    request<Budget[]>('/budgets', { query: { month, exceededOnly, currency } }),
  create: (body: CreateBudgetInput) => request<Budget>('/budgets', { method: 'POST', body }),
  copyFromPreviousMonth: (month: string) => request<Budget[]>('/budgets/copy', { method: 'POST', body: { month } }),
  updateAmount: (id: string, amount: number) => request<Budget>(`/budgets/${id}`, { method: 'PUT', body: { amount } }),
}
