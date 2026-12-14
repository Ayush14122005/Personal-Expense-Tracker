-- ============================================================================
-- Performance & Uniqueness Indexes for Personal Expense Tracker
-- ============================================================================

-- Prevent duplicate category names within the same scope (global or user-owned) and type
CREATE UNIQUE INDEX UX_CATEGORIES_SCOPE_NAME_TYPE
    ON CATEGORIES (NVL(user_id, 0), UPPER(category_name), category_type);

-- Commonly filtered category & account lookups
CREATE INDEX IDX_CATEGORIES_USER_TYPE
    ON CATEGORIES (user_id, category_type);

CREATE INDEX IDX_ACCOUNTS_USER
    ON ACCOUNTS (user_id);

-- Transaction filter & sort indexes
CREATE INDEX IDX_TRANSACTIONS_USER_DATE
    ON TRANSACTIONS (user_id, transaction_date DESC);

CREATE INDEX IDX_TRANSACTIONS_USER_TYPE_DATE
    ON TRANSACTIONS (user_id, transaction_type, transaction_date DESC);

CREATE INDEX IDX_TRANSACTIONS_USER_CAT
    ON TRANSACTIONS (user_id, category_id);

CREATE INDEX IDX_TRANSACTIONS_USER_ACC
    ON TRANSACTIONS (user_id, account_id);

CREATE INDEX IDX_TRANSACTIONS_CURRENCY
    ON TRANSACTIONS (user_id, currency);

-- Monthly budgets uniqueness & lookup indexes
CREATE UNIQUE INDEX UX_BUDGETS_USER_CAT_PERIOD_CURR
    ON MONTHLY_BUDGETS (user_id, NVL(category_id, 0), budget_type, budget_month, budget_year, UPPER(currency));

CREATE INDEX IDX_BUDGETS_USER_PERIOD
    ON MONTHLY_BUDGETS (user_id, budget_year, budget_month);

-- Alerts, Goals, Savings Targets & Recurring Transaction indexes
CREATE INDEX IDX_ALERTS_USER_READ_DATE
    ON BUDGET_ALERTS (user_id, is_read, created_at DESC);

CREATE INDEX IDX_GOALS_USER_STATUS
    ON FINANCIAL_GOALS (user_id, goal_status);

CREATE INDEX IDX_CONTRIB_GOAL_DATE
    ON GOAL_CONTRIBUTIONS (goal_id, contribution_date DESC);

CREATE UNIQUE INDEX UX_SAVINGS_TARGET_USER_PERIOD
    ON SAVINGS_TARGETS (user_id, target_month, target_year, UPPER(currency));

CREATE INDEX IDX_RECURRING_USER_NEXT
    ON RECURRING_TRANSACTIONS (user_id, is_active, next_execution_date);
