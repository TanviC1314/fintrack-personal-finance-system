export interface User {
  id: string
  name: string
  email: string
  createdAt: string
}

export interface TokenResponse {
  accessToken: string
  tokenType: string
  expiresIn: number
}

export type AccountType = 'CURRENT' | 'SAVINGS' | 'CASH'
export type AccountStatus = 'ACTIVE' | 'ARCHIVED'

export interface Account {
  id: string
  name: string
  type: AccountType
  currency: string
  openingBalance: number
  currentBalance: number
  status: AccountStatus
  createdAt: string
}

export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER_IN' | 'TRANSFER_OUT'

export interface Transaction {
  id: string
  accountId: string
  type: TransactionType
  amount: number
  categoryId: string | null
  categoryName: string | null
  description: string | null
  transactionDate: string
  reversedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface DashboardSummary {
  currency: string | null
  month: string
  totalBalance: number
  monthlyIncome: number
  monthlyExpenses: number
  monthlySavings: number
  recentTransactions: Transaction[]
}

export interface MonthlyTrend {
  currency: string | null
  months: { month: string; income: number; expenses: number; savings: number }[]
}

export interface CategorySpendingReport {
  currency: string | null
  month: string
  totalSpent: number
  /** The month the comparison figures come from, as yyyy-MM: always the month before `month`. */
  previousMonth: string
  categories: CategorySpending[]
}

export interface CategorySpending {
  categoryId: string | null
  categoryName: string
  amount: number
  percentage: number
  /** What the same category cost in `previousMonth`; zero when nothing was spent on it then. */
  previousAmount: number
  /** `amount` minus `previousAmount`, worked out by the server in exact decimals. */
  change: number
}

/** Totals for every transaction a search matches, kept apart by the account's currency. */
export interface TransactionSummary {
  count: number
  totals: {
    currency: string
    count: number
    moneyIn: number
    moneyOut: number
    net: number
  }[]
}

export interface Page<T> {
  content: T[]
  /** Zero-based page number. */
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface Category {
  id: string
  name: string
  createdAt: string
  /** How many of your transactions use this category; reversed ones and transfer legs are counted too. */
  transactionCount: number
  /** How many of your budgets, in any month, use this category. */
  budgetCount: number
}

export interface Transfer {
  id: string
  sourceAccountId: string
  destinationAccountId: string
  amount: number
  description: string | null
  transferDate: string
  createdAt: string
}

export interface Budget {
  id: string
  categoryId: string
  categoryName: string
  /** The month the budget applies to, as yyyy-MM. */
  month: string
  currency: string
  amount: number
  spent: number
  /** Negative once the budget is exceeded. */
  remaining: number
  /** Spent as a percentage of the amount; may be above 100. */
  utilisationPercent: number
  exceeded: boolean
}

export interface BalanceHistoryPoint {
  date: string
  balance: number
}

export interface BalanceHistoryResponse {
  currency: string
  points: BalanceHistoryPoint[]
}

export interface AuditEntry {
  id: string
  entityType: 'ACCOUNT' | 'TRANSACTION' | 'TRANSFER'
  entityId: string
  action: 'CREATED' | 'UPDATED' | 'REVERSED' | 'RENAMED' | 'ARCHIVED'
  details: Record<string, unknown>
  createdAt: string
}
