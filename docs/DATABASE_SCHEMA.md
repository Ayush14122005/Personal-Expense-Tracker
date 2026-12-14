# Complete Oracle SQL Database Schema Reference

Refer to [`database/schema.sql`](../database/schema.sql), [`database/indexes.sql`](../database/indexes.sql), [`database/procedures.sql`](../database/procedures.sql), [`database/seed.sql`](../database/seed.sql), [`database/setup.sql`](../database/setup.sql), and [`database/migrate_phase1_to_phase4.sql`](../database/migrate_phase1_to_phase4.sql).

## Tables & Relationships

| Table | Primary Key | Foreign Keys | Key Constraints & Rules |
|---|---|---|---|
| `USERS` | `user_id` | — | `UNIQUE (email)`, `password_hash` stores `bcryptjs` hash |
| `CATEGORIES` | `category_id` | `user_id` (nullable) | `category_type IN ('INCOME','EXPENSE')`, unique functional index `UX_CATEGORIES_SCOPE_NAME_TYPE` |
| `ACCOUNTS` | `account_id` | `user_id` | `UNIQUE (user_id, account_name)`, `opening_balance`, `currency`, `description` |
| `TRANSACTIONS` | `transaction_id` | `user_id`, `account_id`, `category_id` | `amount > 0`, `transaction_type IN ('INCOME','EXPENSE')` |
| `MONTHLY_BUDGETS` | `budget_id` | `user_id`, `category_id` (nullable) | `budget_type IN ('OVERALL','CATEGORY')`, `budget_amount > 0`, `budget_month BETWEEN 1 AND 12`, unique `UX_BUDGETS_USER_CAT_PERIOD_CURR` |
| `BUDGET_ALERTS` | `alert_id` | `user_id`, `budget_id`, `category_id` | `severity IN ('INFO','WARNING','CRITICAL','EXCEEDED')`, `UNIQUE (user_id, threshold_key)` |
| `FINANCIAL_GOALS` | `goal_id` | `user_id` | `target_amount > 0`, `current_saved_amount >= 0`, `goal_status IN ('ACTIVE','COMPLETED','PAUSED')` |
| `GOAL_CONTRIBUTIONS` | `contribution_id` | `goal_id`, `user_id` | `amount > 0`; tracked separately from `TRANSACTIONS` |
| `SAVINGS_TARGETS` | `target_id` | `user_id` | `target_amount > 0`, unique `UX_SAVINGS_TARGET_USER_PERIOD` |
| `RECURRING_TRANSACTIONS` | `recurring_id` | `user_id`, `account_id`, `category_id` | `frequency IN ('DAILY','WEEKLY','MONTHLY','YEARLY')`, `reminder_status IN ('UPCOMING','PAID','OVERDUE','DISMISSED')` |
| `RECURRING_EXECUTIONS` | `execution_id` | `recurring_id`, `user_id`, `transaction_id` | `UNIQUE (recurring_id, scheduled_date)` prevents duplicate recurring transaction generation |

## Views & PL/SQL Procedures
- `VW_TRANSACTION_LEDGER` — Joined transaction ledger with account and category names.
- `VW_MONTHLY_FINANCIAL_SUMMARY` — Monthly income, expenses, and net savings grouped by user and currency.
- `SP_ADD_TRANSACTION` — Atomic stored procedure validating positive amount, account ownership, and category type match.
- `SP_UPSERT_MONTHLY_BUDGET` — Idempotent `MERGE` supporting both `OVERALL` and `CATEGORY` monthly budgets.
