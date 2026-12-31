import { request } from './client'
import type { Page, Transfer } from './types'

export interface CreateTransferInput {
  sourceAccountId: string
  destinationAccountId: string
  amount: number
  description: string | null
  transferDate: string
}

export interface TransferListParams {
  page: number
  size: number
  /** Matches either side of a transfer, so it covers money both into and out of that account. */
  accountId?: string
  /** Inclusive bounds (yyyy-MM-dd) on the transfer's own date, not on when it was recorded. */
  from?: string
  to?: string
  /** Matches anywhere in the description, ignoring case. A transfer with no description never matches. */
  q?: string
}

export const transfersApi = {
  list: ({ page, size, accountId, from, to, q }: TransferListParams) =>
    request<Page<Transfer>>('/transfers', { query: { page, size, accountId, from, to, q } }),
  /** The idempotency key makes a retry of the same request safe: the server never moves the money twice. */
  create: (body: CreateTransferInput, idempotencyKey: string) =>
    request<Transfer>('/transfers', { method: 'POST', body, headers: { 'Idempotency-Key': idempotencyKey } }),
}
