# Project Progress

Ticked items are committed, compile and pass their relevant checks. Work pauses for review
at the end of each phase. All eight phases are complete; the CI pipeline is validated with
actionlint but has not run on GitHub yet because the repository has not been pushed.

## Phase 1 – Project foundation
- [x] Initialize repository and add README
- [x] Configure Spring Boot and Maven
- [x] Add project package structure
- [x] Configure PostgreSQL and Docker Compose
- [x] Add Flyway database migration setup

## Phase 2 – Database and authentication
- [x] User entity and repository
- [x] Registration DTOs and validation
- [x] User registration service
- [x] Authentication and JWT security
- [x] Authentication unit and integration tests

## Phase 3 – Account management
- [x] Account entity and migration
- [x] Account repository
- [x] Account creation service
- [x] Account REST endpoints
- [x] Account validation and error handling tests

## Phase 4 – Transactions
- [x] Transaction entity and migration
- [x] Income and expense services
- [x] Transaction REST endpoints
- [x] Filtering and pagination
- [x] Transaction unit and integration tests

## Phase 5 – Transfers
- [x] Transfer entity and migration
- [x] Atomic money transfer service
- [x] Idempotency protection
- [x] Transfer API endpoints
- [x] Rollback and concurrency tests

## Phase 6 – Dashboard and budgets
- [x] Dashboard aggregation queries
- [x] Financial summary endpoints
- [x] Categories and budget management
- [x] Budget validation and tests

## Phase 7 – Frontend
- [x] React + TypeScript setup
- [x] Authentication pages
- [x] Dashboard layout
- [x] Account screens
- [x] Transaction screens
- [x] Transfer and budget screens
- [x] API integration (every page runs against the real API; the profile page was added)

## Phase 8 – Quality and delivery
- [x] Dockerfiles
- [x] GitHub Actions CI
- [x] API documentation and Postman collection
- [x] Architecture diagrams and screenshots
- [x] Final README and setup documentation

## Daily improvements
Small follow-up features, one or two commits each.

- [x] 2026-11-25 Search transactions by description (API parameter `q` and a search box on the transactions page)
- [x] 2026-11-27 Budget progress colour states: amber Warning pill + text at 80-99%, red Over budget pill above 100%
- [x] 2026-11-28 CSV export button on the transactions page (up to 1000 rows, respects current filters)
- [x] 2026-11-29 Top expenses this month panel on the dashboard (top 5 expenses sorted by amount, alongside Recent transactions)
- [x] 2026-11-30 Month-over-month delta on stat cards (% change vs previous month for Income, Expenses, Savings; colour-coded; 8 unit tests)
- [x] 2026-12-01 "No category" filter on transactions (backend uncategorized=true param + 3 integration tests; frontend "No category" option in category dropdown)
- [x] 2026-12-02 Live balance warning on the transfer form: amber hint appears as soon as the entered amount exceeds the source balance, without requiring a submission (warning prop added to Field/TextField; 3 new tests)
- [x] 2026-12-03 Balance history endpoint: GET /api/v1/accounts/{id}/balance-history returns one closing-balance point per day for the last N days (1–90, default 30); running balance computed from opening balance + aggregated daily net changes; reversed transactions excluded; 6 integration tests; openapi.json updated
- [x] 2026-12-04 Balance sparkline on account rows: each active account fetches the last 30 days of real balance history and renders a colour-coded inline SVG sparkline (green/rising, red/falling, slate/flat); degrades silently while loading or when fewer than two points exist; 6 new tests (Sparkline component + AccountsPage integration)
- [x] 2026-12-05 Copy last month's budgets: POST /api/v1/budgets/copy keeps budgets the month already has, is all-or-nothing and scoped to the caller (5 integration tests, openapi.json updated); "Copy from <month>" button on an empty Budgets month (2 new tests)
- [x] 2026-12-06 Remember last account: the add-transaction form starts on the account last used (id only, kept in the browser, used only if it is one of the user's own accounts; 4 unit tests + 2 form tests)
- [x] 2026-12-07 "This month" and "Last month" quick date ranges on the transactions page (monthRange helper, 2 new tests)
- [x] 2026-12-08 Daily spending allowance on the current month's budget cards (whole cents, rounded down; 6 new tests)
- [x] 2026-12-09 Net total balance on the accounts page: AccountTotals footer sums active balances grouped by currency so users see net worth at a glance (3 new tests)
- [x] 2026-12-12 Savings rate on the savings stat card: "X% of income saved" shown when income is positive and savings are non-negative; hidden on overspend or zero income (3 new tests)
- [x] 2026-12-12 Press N to open Add Transaction from any page: useNavShortcut hook navigates to /transactions/new unless an input, textarea or select is focused (6 unit tests)
- [x] 2026-12-13 CSV export button on the transfers page, mirroring the transactions export (transfersToCsv helper, 5 new tests)
- [x] 2026-12-14 "Show" filter on the Profile page's Recent activity log (Accounts/Transactions/Transfers), using the existing entityType parameter on GET /api/v1/audit-logs; 4 new tests
- [x] 2026-12-15 "Budgets this month" card on the dashboard: total spent against total budgeted with a progress bar, over-budget count and a link to Budgets; totals summed in whole cents from the real budgets API and limited to the selected currency (13 new tests)
- [x] 2026-12-17 Totals for the filtered transactions: a bar above the table shows money in, money out and net over every page, not just the one on screen, from a new GET /api/v1/transactions/summary endpoint that reuses the list's filters and specification (grouped SQL sums over the exact numeric amounts, one block per currency, scoped to the caller; 9 backend and 4 frontend tests)
- [x] 2026-12-18 Filter transactions by amount: "Smallest amount" and "Largest amount" fields on the transactions page, kept in the address like every other filter, backed by new minAmount/maxAmount parameters on GET /api/v1/transactions and /transactions/summary; bounds are inclusive and compared in SQL against the exact stored decimal, applied after the owner condition so they never widen what a caller can see, and the bar warns when the smallest is above the largest (9 backend and 9 frontend tests, openapi.json updated)
- [x] 2026-12-19 How each category compares with last month: every line of the dashboard's spending legend says whether that category cost more or less than the same category the month before, naming the month and marking a category that is new this month, from new previousMonth, previousAmount and change fields on GET /api/v1/dashboard/categories; both months come from the same owner-scoped aggregate query and the difference is an exact decimal subtraction, never browser arithmetic (6 backend and 11 frontend tests, openapi.json updated)
- [x] 2026-12-20 Spending with no budget: the Budgets page names the categories the chosen month was spent on with no limit set, from the server's own per-category sums for that month and currency, and the "Set a budget" button opens the new-budget form on that category and the amount already spent; uncategorised spending and categories the user no longer has are left out, and the card is hidden while "only over budget" is on (12 frontend tests: new unbudgeted and moneyInputValue helpers plus the page)
- [x] 2026-12-22 Category chip on transaction rows: CategoryChip shows a styled pill with the category name or a muted "No category" pill when no category is set (3 new tests)
- [x] 2026-12-22 Account name links to filtered transactions: clicking an active account's name in the accounts list navigates to /transactions?accountId=... (1 new test, MemoryRouter added to test setup)
- [x] 2026-12-22 Transaction count in the totals bar: the in/out/net bar now shows "N transactions" at the right edge (5 new tests in TransactionTotals.test.tsx)
- [x] 2026-12-24 Account filter on the transfer history: an "Account" select beside the History heading narrows the list to one account, sent to the existing accountId parameter on GET /api/v1/transfers, which matches either side of a transfer so money both into and out of that account is shown; the choice lives in the URL so the view can be linked to and survives Back, changing it returns to the first page, the CSV export sends the same filter, the empty state offers a way back to every transfer, and the select is hidden when there is only one account (7 new tests in TransfersPage.test.tsx)
- [x] 2026-12-24 Fixed `npx tsc -b` on main: the TransactionTotals test fixtures were missing the count fields TransactionSummary had gained (test data only, component unchanged)
- [x] 2026-12-24 Press / to focus the description search on the transactions page: adds useFocusShortcut hook (ported from ChapelBook) to TransactionFilters (1 new test)
- [x] 2026-12-24 Account opening month in the account row meta: each row now says "opened Month Year" so users can see when an account was created (1 new test)
- [x] 2026-12-24 CategoryChip in dashboard recent transactions: replaces the plain text category subtitle in the recent-transactions table with the same CategoryChip used on the transactions page (3 new tests)
- [x] 2026-12-25 Change your own password: a Password card on the Profile page sends the current and new password to a new `PUT /api/v1/users/me/password`, which takes the account from the bearer token and never from the request, so no caller can reach another user's password, and still requires the current password so a stolen token alone cannot lock an owner out; the replacement is held to the registration rules, reusing the password in use is refused, and a wrong current password answers 400 (not 401) so it is shown on the field instead of looking like an expired session (6 backend and 8 frontend tests, openapi.json and the README endpoint table updated)
- [x] 2026-12-27 Date range on the transfer history: "From" and "To" fields beside the Account select narrow the list to transfers made between two dates, sent to new from/to parameters on `GET /api/v1/transfers`; both bounds are inclusive and compared in SQL against the transfer's own stored date rather than when the row was written, and they are added after the owner condition so neither bound can widen what a caller sees (a range plus another user's account id still returns nothing). The dates live in the URL so a month can be linked to and survives Back, changing one returns to the first page, each field bounds the other so a range cannot be set the wrong way round, the CSV export sends the same range, and the empty state says nothing moved between those dates (6 backend and 7 frontend tests; openapi.json regenerated and the README endpoint table updated)
- [x] 2026-12-28 Descriptions you have written before, offered as you type: the Description field on the add- and edit-transaction form now reads the user's own past wording from a new `GET /api/v1/transactions/descriptions` and attaches it as a datalist, so the browser narrows the list as the field is typed into. The query reads only the caller's own transactions (the owner condition comes from the account, as everywhere else) because a description says what a person spends money on; each description is listed once, most recently used first, and transfer legs and reversed transactions are left out, since their text is written by the transfer or was undone. `limit` is clamped to 1-25 (default 10) rather than refused, and when the answer is empty or the request fails the field stays an ordinary text field so a description can always be typed by hand (10 backend and 5 frontend tests; openapi.json regenerated and the README endpoint table updated)
- [x] 2026-12-29 What uses a category, said before the delete is refused: every row in the Categories dialog now names what points at that category — "12 transactions and 2 budgets", or "Not used yet" — and the Delete button of a category something uses is disabled and says why, instead of letting the click through and showing an error afterwards. The figures come from new `transactionCount` and `budgetCount` fields on `GET /api/v1/categories`, counted in two grouped queries over the caller's own rows (the transaction side scoped through the account's owner, as everywhere else), so no other user's spending can be seen or inferred. They count exactly what the server refuses a delete for: reversed transactions and transfer legs are included, because they are history that still names the category, so the dialog can never promise a delete the server would turn down (4 backend and 5 frontend tests; openapi.json regenerated)
- [x] 2026-12-30 Copy a transaction: every row of money in or out carries a copy icon that opens the add form already filled in from that transaction — the same type, account, amount, category and wording, dated today, because a copy is a new entry and not the old one moved — so the weekly shop or a monthly fee is two clicks rather than five fields. The id travels in the address (`/transactions/new?duplicate=<id>`) so a copy can be opened in a new tab or linked to, and the figures are read back from `GET /api/v1/transactions/{id}`, which is scoped to the caller like every other read: another user's id answers 404 and the form simply opens empty with a note. A transfer leg and a reversed entry get no copy icon, since a leg belongs to its transfer and a reversed entry was undone; an account or category the user no longer has is left for them to choose rather than silently dropped, and nothing is ever sent to the original (10 frontend tests)
- [x] 2026-12-31 Find a transfer by what it says: a search box beside the account and date filters on the transfer history, so "which one was the rent?" is a few keystrokes rather than paging through the list. A transaction could already be found by its wording but a transfer could not, although transfers carry a description too. It is backed by a new `q` parameter on `GET /api/v1/transfers`, matching anywhere in the description and ignoring case; the term is added after the owner condition like every other filter, so it can only narrow what a caller sees — the same wording returns each user only their own transfers, and a search plus another user's account id still returns nothing. `%`, `_` and the escape character are escaped so a search for "50%" is not a wildcard, a blank term is no filter at all, and a term longer than any description is cut rather than refused. The matching is the server's, so a search covers every transfer and not just the ten rows on screen, and the CSV export sends the same term. The term lives in the address so a search can be linked to and survives Back, changing it returns to the first page, pressing / focuses the box as on the transactions page, and an unmatched search says that a transfer with no description is never matched rather than claiming nothing ever moved (7 backend and 7 frontend tests; openapi.json regenerated and the README endpoint table updated)
- [x] 2026-12-31 Three small touches alongside it: a total transfer count in the history header, a "This week" quick filter on the transactions page and filter-as-you-type on the category list (frontend only)
- [x] 2027-01-01 The budget, shown where the money is spent: the add- and edit-transaction form now says under the category where that category's budget stands for the month the entry falls in — "Food: €200.00 left of €300.00 this month" — and, once an amount is typed, what this entry would leave ("This one leaves €174.50") or, in amber, how far past the limit it would go ("This one takes it €30.00 over"). A budget that is already overspent says so rather than showing a negative amount left. The figures come from the real `GET /api/v1/budgets` for the month of the chosen date and the currency of the chosen account, which the client now sends, since a limit in another currency is a different limit; nothing is guessed in the browser and the line cannot disagree with the Budgets page. Editing an expense takes its old amount back out of the server's `spent` first, so changing 20.00 to 25.00 counts five euro more rather than twenty-five twice, and every subtraction is made in whole cents so no floating-point drift can reach a figure about money. Income is never budgeted and a category being created cannot have a budget yet, so neither asks the server, and an empty or failed answer simply means no line (9 helper unit tests and 8 form tests)
