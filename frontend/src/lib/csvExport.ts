import type { Account, Transaction, Transfer } from '../api/types'

function csvCell(value: string): string {
  if (/[,"\n]/.test(value)) return '"' + value.replace(/"/g, '""') + '"'
  return value
}

/** Converts a list of transactions into a CSV string. Accounts are needed to look up names and currencies. */
export function transactionsToCsv(transactions: Transaction[], accounts: Account[]): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a]))
  const header = ['Date', 'Description', 'Category', 'Account', 'Type', 'Amount', 'Currency', 'Reversed']
  const rows = transactions.map((t) => {
    const account = accountMap.get(t.accountId)
    return [
      t.transactionDate,
      t.description ?? '',
      t.categoryName ?? '',
      account?.name ?? '',
      t.type,
      String(t.amount),
      account?.currency ?? '',
      t.reversedAt ? 'yes' : 'no',
    ]
  })
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
}

/** Converts a list of transfers into a CSV string. Accounts are needed to look up names and the source currency. */
export function transfersToCsv(transfers: Transfer[], accounts: Account[]): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a]))
  const header = ['Date', 'From', 'To', 'Description', 'Amount', 'Currency']
  const rows = transfers.map((t) => {
    const from = accountMap.get(t.sourceAccountId)
    const to = accountMap.get(t.destinationAccountId)
    return [t.transferDate, from?.name ?? '', to?.name ?? '', t.description ?? '', String(t.amount), from?.currency ?? '']
  })
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
}

/** Triggers a browser file download for the given CSV text. */
export function downloadCsv(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
