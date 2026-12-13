import { describe, expect, it } from 'vitest'
import type { Account, Transaction, Transfer } from '../api/types'
import { transactionsToCsv, transfersToCsv } from './csvExport'

const account: Account = {
  id: 'a1',
  name: 'Checking',
  type: 'CURRENT',
  currency: 'EUR',
  openingBalance: 0,
  currentBalance: 500,
  status: 'ACTIVE',
  createdAt: '2025-01-01T00:00:00Z',
}

const savings: Account = { ...account, id: 'a2', name: 'Savings', currency: 'EUR' }

function makeTx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx1',
    accountId: 'a1',
    type: 'EXPENSE',
    amount: 12.5,
    categoryId: 'c1',
    categoryName: 'Food',
    description: 'Lunch',
    transactionDate: '2025-03-05',
    reversedAt: null,
    createdAt: '2025-03-05T12:00:00Z',
    updatedAt: '2025-03-05T12:00:00Z',
    ...overrides,
  }
}

describe('transactionsToCsv', () => {
  it('produces a header row followed by one data row per transaction', () => {
    const csv = transactionsToCsv([makeTx()], [account])
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe('Date,Description,Category,Account,Type,Amount,Currency,Reversed')
    expect(lines).toHaveLength(2)
  })

  it('fills each column with the right value', () => {
    const csv = transactionsToCsv([makeTx()], [account])
    const data = csv.split('\r\n')[1]
    expect(data).toBe('2025-03-05,Lunch,Food,Checking,EXPENSE,12.5,EUR,no')
  })

  it('marks reversed transactions', () => {
    const csv = transactionsToCsv([makeTx({ reversedAt: '2025-03-06T10:00:00Z' })], [account])
    expect(csv).toContain(',yes')
  })

  it('handles a transaction with no description or category', () => {
    const csv = transactionsToCsv([makeTx({ description: null, categoryName: null, categoryId: null })], [account])
    const data = csv.split('\r\n')[1]
    expect(data).toBe('2025-03-05,,,Checking,EXPENSE,12.5,EUR,no')
  })

  it('quotes values that contain commas', () => {
    const csv = transactionsToCsv([makeTx({ description: 'Coffee, tea' })], [account])
    expect(csv).toContain('"Coffee, tea"')
  })

  it('quotes and doubles internal quotes', () => {
    const csv = transactionsToCsv([makeTx({ description: 'He said "hi"' })], [account])
    expect(csv).toContain('"He said ""hi"""')
  })

  it('returns only the header when given no transactions', () => {
    const csv = transactionsToCsv([], [account])
    expect(csv).toBe('Date,Description,Category,Account,Type,Amount,Currency,Reversed')
  })

  it('leaves the account columns empty when the account id is unknown', () => {
    const csv = transactionsToCsv([makeTx({ accountId: 'unknown' })], [account])
    const data = csv.split('\r\n')[1]
    expect(data).toContain(',,no')
  })
})

function makeTransfer(overrides: Partial<Transfer> = {}): Transfer {
  return {
    id: 't1',
    sourceAccountId: 'a1',
    destinationAccountId: 'a2',
    amount: 50,
    description: 'Rent split',
    transferDate: '2025-03-05',
    createdAt: '2025-03-05T12:00:00Z',
    ...overrides,
  }
}

describe('transfersToCsv', () => {
  it('produces a header row followed by one data row per transfer', () => {
    const csv = transfersToCsv([makeTransfer()], [account, savings])
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe('Date,From,To,Description,Amount,Currency')
    expect(lines).toHaveLength(2)
  })

  it('fills each column with the right value', () => {
    const csv = transfersToCsv([makeTransfer()], [account, savings])
    const data = csv.split('\r\n')[1]
    expect(data).toBe('2025-03-05,Checking,Savings,Rent split,50,EUR')
  })

  it('handles a transfer with no description', () => {
    const csv = transfersToCsv([makeTransfer({ description: null })], [account, savings])
    const data = csv.split('\r\n')[1]
    expect(data).toBe('2025-03-05,Checking,Savings,,50,EUR')
  })

  it('quotes a description that contains a comma', () => {
    const csv = transfersToCsv([makeTransfer({ description: 'Rent, split' })], [account, savings])
    expect(csv).toContain('"Rent, split"')
  })

  it('returns only the header when given no transfers', () => {
    const csv = transfersToCsv([], [account, savings])
    expect(csv).toBe('Date,From,To,Description,Amount,Currency')
  })

  it('leaves the account columns empty when an account id is unknown', () => {
    const csv = transfersToCsv([makeTransfer({ sourceAccountId: 'unknown', destinationAccountId: 'unknown' })], [account, savings])
    const data = csv.split('\r\n')[1]
    expect(data).toBe('2025-03-05,,,Rent split,50,')
  })
})
