-- ============================================================================
-- Stored Procedures and Analytical Views (Oracle SQL / PL-SQL)
-- ============================================================================

-- View: Transaction ledger joined with category and account names
CREATE OR REPLACE VIEW VW_TRANSACTION_LEDGER AS
SELECT
    t.transaction_id,
    t.user_id,
    t.account_id,
    a.account_name,
    a.account_type,
    t.category_id,
    c.category_name,
    c.category_type,
    t.transaction_date,
    t.description,
    t.subcategory,
    t.amount,
    t.currency,
    t.transaction_type,
    t.notes,
    t.created_at,
    t.updated_at
FROM TRANSACTIONS t
JOIN ACCOUNTS a   ON t.account_id = a.account_id
JOIN CATEGORIES c ON t.category_id = c.category_id;
/

-- View: Monthly Income, Expense, and Net Savings grouped by user and currency
CREATE OR REPLACE VIEW VW_MONTHLY_FINANCIAL_SUMMARY AS
SELECT
    user_id,
    TO_CHAR(transaction_date, 'YYYY-MM') AS year_month,
    EXTRACT(YEAR FROM transaction_date)  AS tx_year,
    EXTRACT(MONTH FROM transaction_date) AS tx_month,
    currency,
    SUM(CASE WHEN transaction_type = 'INCOME'  THEN amount ELSE 0 END) AS total_income,
    SUM(CASE WHEN transaction_type = 'EXPENSE' THEN amount ELSE 0 END) AS total_expenses,
    SUM(CASE WHEN transaction_type = 'INCOME'  THEN amount ELSE -amount END) AS net_savings,
    COUNT(*) AS transaction_count
FROM TRANSACTIONS
GROUP BY
    user_id,
    TO_CHAR(transaction_date, 'YYYY-MM'),
    EXTRACT(YEAR FROM transaction_date),
    EXTRACT(MONTH FROM transaction_date),
    currency;
/

-- Procedure: Safely create a transaction after validating account & category ownership
CREATE OR REPLACE PROCEDURE SP_ADD_TRANSACTION (
    p_user_id          IN  TRANSACTIONS.user_id%TYPE,
    p_account_id       IN  TRANSACTIONS.account_id%TYPE,
    p_category_id      IN  TRANSACTIONS.category_id%TYPE,
    p_transaction_date IN  TRANSACTIONS.transaction_date%TYPE,
    p_description      IN  TRANSACTIONS.description%TYPE,
    p_subcategory      IN  TRANSACTIONS.subcategory%TYPE,
    p_amount           IN  TRANSACTIONS.amount%TYPE,
    p_currency         IN  TRANSACTIONS.currency%TYPE,
    p_transaction_type IN  TRANSACTIONS.transaction_type%TYPE,
    p_notes            IN  TRANSACTIONS.notes%TYPE,
    p_transaction_id   OUT TRANSACTIONS.transaction_id%TYPE
) AS
    v_acc_count NUMBER;
    v_cat_type  CATEGORIES.category_type%TYPE;
BEGIN
    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE_APPLICATION_ERROR(-20001, 'Transaction amount must be greater than zero.');
    END IF;

    SELECT COUNT(*)
      INTO v_acc_count
      FROM ACCOUNTS
     WHERE account_id = p_account_id
       AND user_id = p_user_id;

    IF v_acc_count = 0 THEN
        RAISE_APPLICATION_ERROR(-20002, 'Account does not exist or does not belong to user.');
    END IF;

    SELECT category_type
      INTO v_cat_type
      FROM CATEGORIES
     WHERE category_id = p_category_id
       AND (user_id IS NULL OR user_id = p_user_id);

    IF v_cat_type <> UPPER(p_transaction_type) THEN
        RAISE_APPLICATION_ERROR(-20003, 'Category type does not match transaction type.');
    END IF;

    INSERT INTO TRANSACTIONS (
        user_id, account_id, category_id, transaction_date,
        description, subcategory, amount, currency, transaction_type, notes
    ) VALUES (
        p_user_id, p_account_id, p_category_id, p_transaction_date,
        p_description, p_subcategory, p_amount, UPPER(p_currency), UPPER(p_transaction_type), p_notes
    )
    RETURNING transaction_id INTO p_transaction_id;

    COMMIT;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20004, 'Category does not exist or is not accessible.');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE;
END;
/

-- Procedure: Upsert monthly budget safely (prevents duplicates for OVERALL and CATEGORY)
CREATE OR REPLACE PROCEDURE SP_UPSERT_MONTHLY_BUDGET (
    p_user_id       IN MONTHLY_BUDGETS.user_id%TYPE,
    p_category_id   IN MONTHLY_BUDGETS.category_id%TYPE,
    p_budget_type   IN MONTHLY_BUDGETS.budget_type%TYPE,
    p_budget_month  IN MONTHLY_BUDGETS.budget_month%TYPE,
    p_budget_year   IN MONTHLY_BUDGETS.budget_year%TYPE,
    p_budget_amount IN MONTHLY_BUDGETS.budget_amount%TYPE,
    p_currency      IN MONTHLY_BUDGETS.currency%TYPE DEFAULT 'INR'
) AS
BEGIN
    MERGE INTO MONTHLY_BUDGETS b
    USING (
        SELECT
            p_user_id      AS user_id,
            p_category_id  AS category_id,
            p_budget_type  AS budget_type,
            p_budget_month AS budget_month,
            p_budget_year  AS budget_year,
            UPPER(p_currency) AS currency
        FROM DUAL
    ) src
    ON (
        b.user_id = src.user_id
        AND NVL(b.category_id, 0) = NVL(src.category_id, 0)
        AND b.budget_type = src.budget_type
        AND b.budget_month = src.budget_month
        AND b.budget_year = src.budget_year
        AND UPPER(b.currency) = src.currency
    )
    WHEN MATCHED THEN
        UPDATE SET b.budget_amount = p_budget_amount
    WHEN NOT MATCHED THEN
        INSERT (user_id, category_id, budget_type, budget_month, budget_year, budget_amount, currency)
        VALUES (p_user_id, p_category_id, p_budget_type, p_budget_month, p_budget_year, p_budget_amount, src.currency);

    COMMIT;
END;
/
