# REST API Documentation (Phase 1)

Base URL: `http://localhost:5000/api`  
All protected endpoints require header: `Authorization: Bearer <jwt_token>`

## Health Check
- `GET /health` — Returns server status and Oracle DB connection check.

## Authentication
- `POST /auth/register` — `{ fullName, email, password }` → creates user + default accounts (`Bank Account`, `Cash`), sets `HttpOnly` cookie, returns `{ user, token }`.
- `POST /auth/login` — `{ email, password, rememberMe }` → sets `HttpOnly` cookie (30 days if `rememberMe`), returns `{ user, token }`.
- `POST /auth/logout` — Clears `HttpOnly` session cookie.
- `GET /auth/me` — Returns authenticated user profile.

## Transactions
- `GET /transactions` — Query params: `page`, `limit`, `search` (matches description, notes, category, account, or Transaction ID), `startDate`, `endDate`, `categoryId`, `subcategory`, `accountId`, `type` (`INCOME`|`EXPENSE`), `currency`, `minAmount`, `maxAmount`, `sortBy` (`date`|`amount`), `sortOrder` (`asc`|`desc`).
- `GET /transactions/:id` — Fetch single transaction scoped to authenticated user.
- `POST /transactions` — Create transaction (`accountId`, `categoryId`, `transactionDate`, `description`, `subcategory`, `amount`, `currency`, `transactionType`, `notes`).
- `PUT /transactions/:id` — Update transaction scoped to authenticated user.
- `DELETE /transactions/:id` — Delete transaction scoped to authenticated user.

## Income
- `GET /income` — Paginated/filtered list restricted to `INCOME`.
- `POST /income` — Creates an `INCOME` transaction (rejects `EXPENSE` categories).
- `GET /income/summary` — Returns overall (with `averageIncome`), monthly, category breakdowns, and `latestTransaction` for `INCOME`.

## Expenses
- `GET /expenses` — Paginated/filtered list restricted to `EXPENSE`.
- `POST /expenses` — Creates an `EXPENSE` transaction (rejects `INCOME` categories).
- `GET /expenses/summary` — Returns overall (with `averageExpense`), monthly, category breakdowns, and `latestTransaction` for `EXPENSE`.

## Categories
- `GET /categories` — Optional `?type=INCOME|EXPENSE&search=...`. Returns default system categories and user's custom categories with `transactionCount`.
- `POST /categories` — Create custom user category (`categoryName`, `categoryType`, `description`) with duplicate-name protection.
- `PUT /categories/:id` — Update user-owned custom category (system defaults are protected with `403`).
- `DELETE /categories/:id` — Delete user-owned custom category (`409` if referenced by transactions).

## Accounts
- `GET /accounts` — Optional `?type=...&search=...`. List user accounts with currency-matched `totalIncome`, `totalExpenses`, `transactionCount`, and `currentBalance` (`Opening Balance + Income - Expenses`).
- `POST /accounts` — Create account (`accountName`, `accountType`, `currency`, `openingBalance`, `description`).
- `PUT /accounts/:id` — Update user account.
- `DELETE /accounts/:id` — Delete user account (`409` if referenced by transactions).

## Financial Summaries & Analytics
- `GET /summary` — Currency-grouped overall totals (`totalIncome`, `totalExpenses`, `netSavings`, `savingsRate`, `averageMonthlyExpenses`, `totalTransactions`, `activeMonths`). Supports `startDate`, `endDate`, `month`, `currency`, `accountId`, `categoryId`.
- `GET /summary/monthly` — Monthly totals grouped by `yearMonth` and `currency`.
- `GET /summary/category` — Category totals grouped by `categoryName`, `transactionType`, and `currency`.
- `GET /summary/account` — Account totals grouped by `accountName` and `currency`.
- `GET /summary/daily` — Daily expense/income breakdown (`days`) and per-currency stats (`highestSpendingDay`, `lowestSpendingDay`, `averageDailySpending`, `activeSpendingDays`). Supports `?month=YYYY-MM` or `startDate`/`endDate`.

## Phase 4: Budgets & Performance
- `GET /budgets` — Filter by `month`, `year`, `categoryId`, `budgetType` (`OVERALL`|`CATEGORY`), `currency`, `search`.
- `POST /budgets` / `PUT /budgets/:id` / `DELETE /budgets/:id` — Manage budgets with duplicate prevention and configurable warning/critical thresholds.
- `GET /budgets/summary` — Non-double-counted KPI summary (`totalMonthlyBudget`, `totalActualExpenses`, `remainingBudget`, `overallUtilisationPct`, `exceededCount`).
- `GET /budgets/performance` — Current vs previous month category budget comparison and multi-month historical trend.

## Phase 4: Smart Alerts
- `GET /alerts` — Active/unread alerts + `unreadCount`.
- `GET /alerts/history` — Historical alerts.
- `PUT /alerts/:id/read` / `PUT /alerts/read-all` — Mark alert(s) as read.

## Phase 4: Spending Intelligence & Recommendations
- `GET /intelligence/analysis` — Statistical spending analysis (`highestExpenseCategory`, `mostFrequentExpenseCategory`, increasing/decreasing categories, unusual variance `Mean + 2σ`).
- `GET /intelligence/recommendations` — Data-driven advisory recommendations (`isRecommendation: true`).

## Phase 4: Financial Goals & Savings Planner
- `GET /goals` / `POST /goals` / `GET /goals/:id` / `PUT /goals/:id` / `DELETE /goals/:id`
- `GET /goals/:id/contributions` / `POST /goals/:id/contributions` / `PUT /goals/:id/contributions/:contributionId`
- `GET /savings/summary` / `GET /savings/history` / `PUT /savings/target`

## Phase 4: Recurring Transactions & Bill Reminders
- `GET /recurring-transactions` / `POST /recurring-transactions` / `PUT /recurring-transactions/:id` / `DELETE /recurring-transactions/:id`
- `POST /recurring-transactions/:id/pause` / `POST /recurring-transactions/:id/resume` / `POST /recurring-transactions/:id/execute`
- `GET /recurring-transactions/reminders` / `PUT /recurring-transactions/:id/reminder-status`

## Phase 5: Financial Reports & Exports
- `GET /reports/preview` — Query params: `reportType` (`transactions`|`monthly`|`category`|`budget`), `startDate`, `endDate`, `currency`, `type`, `month`, `year`. Returns JSON `{ reportType, title, overallSummary, columns, rows }`.
- `GET /reports/export` — Same query params + `format` (`csv`|`excel`|`pdf`). Streams downloadable attachment (`text/csv`, `.xlsx`, or `.pdf`) scoped to the authenticated user.

## Example Response Format
```json
{
  "success": true,
  "data": [
    {
      "currency": "INR",
      "totalIncome": 54754,
      "totalExpenses": 57903.28,
      "netSavings": -3149.28,
      "savingsRate": -5.75,
      "averageMonthlyExpenses": 11580.66,
      "totalTransactions": 276
    }
  ]
}
```
