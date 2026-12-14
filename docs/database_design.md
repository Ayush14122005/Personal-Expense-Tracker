# Database Architecture Design (Oracle SQL)

## Overview
The database is designed in Oracle SQL (12c+ / 19c / 21c XE / 23ai Free) following Third Normal Form (3NF) with strict referential integrity, domain checks, and multi-user isolation.

## Entity Relationship Summary

| Table | Primary Key | Foreign Keys | Purpose |
|---|---|---|---|
| `USERS` | `user_id` | — | Stores registered user accounts and `bcrypt` password hashes |
| `CATEGORIES` | `category_id` | `user_id` (nullable) | Stores global default categories (`user_id IS NULL`) and user-defined custom categories |
| `ACCOUNTS` | `account_id` | `user_id` | Payment/receiving accounts (e.g., `CUB - online payment`, `Cash`, `UPI`) |
| `TRANSACTIONS` | `transaction_id` | `user_id`, `account_id`, `category_id` | Core financial ledger for `INCOME` and `EXPENSE` entries |
| `MONTHLY_BUDGETS` | `budget_id` | `user_id`, `category_id` (nullable) | Supports both `OVERALL` (`category_id IS NULL`) and `CATEGORY` monthly budgets with thresholds |
| `BUDGET_ALERTS` | `alert_id` | `user_id`, `budget_id`, `category_id` | Stores deduplicated 70%/90%/100% threshold & goal milestone alerts (`uq_alerts_user_threshold`) |
| `FINANCIAL_GOALS` | `goal_id` | `user_id` | Long-term savings goals (`ACTIVE`, `COMPLETED`, `PAUSED`) |
| `GOAL_CONTRIBUTIONS` | `contribution_id` | `goal_id`, `user_id` | Explicit goal funding entries stored separately from ordinary expenses |
| `SAVINGS_TARGETS` | `target_id` | `user_id` | Monthly savings targets per `(user_id, target_month, target_year, currency)` |
| `RECURRING_TRANSACTIONS` | `recurring_id` | `user_id`, `account_id`, `category_id` | Recurring income/expense schedules and bill reminder tracking |
| `RECURRING_EXECUTIONS` | `execution_id` | `recurring_id`, `user_id`, `transaction_id` | Audit & duplicate-prevention table enforcing unique `(recurring_id, scheduled_date)` |

## Integrity & Security Rules
1. **Password Security:** `USERS.password_hash` only stores salted `bcrypt` hashes; plaintext passwords are never persisted.
2. **Domain Constraints:**
   - `CATEGORIES.category_type IN ('INCOME', 'EXPENSE')`
   - `TRANSACTIONS.transaction_type IN ('INCOME', 'EXPENSE')`
   - `TRANSACTIONS.amount > 0`
   - `MONTHLY_BUDGETS.budget_amount > 0` and `budget_month BETWEEN 1 AND 12`
3. **Uniqueness:**
   - `USERS.email` is unique.
   - `ACCOUNTS (user_id, account_name)` is unique.
   - `CATEGORIES` uses a functional unique index `UX_CATEGORIES_SCOPE_NAME_TYPE` on `(NVL(user_id, 0), UPPER(category_name), category_type)`.
   - `MONTHLY_BUDGETS` enforces `UQ_MONTHLY_BUDGET_USER_CAT` on `(user_id, category_id, budget_month, budget_year)`.
4. **User Data Isolation:** Every API query scopes `ACCOUNTS`, `TRANSACTIONS`, `MONTHLY_BUDGETS`, and custom `CATEGORIES` by authenticated `user_id`.
5. **Audit Timestamps:** `TRG_USERS_UPDATED_AT`, `TRG_TRANSACTIONS_UPDATED_AT`, and `TRG_BUDGETS_UPDATED_AT` automatically maintain `updated_at` on updates.

## Execution Order
Run the scripts in order inside SQL*Plus / SQLcl / SQL Developer:
1. `@database/schema.sql`
2. `@database/indexes.sql`
3. `@database/procedures.sql`
4. `@database/seed.sql`
