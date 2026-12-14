-- ============================================================================
-- Seed Script: Default System Categories (user_id IS NULL)
-- Idempotent via MERGE so re-running does not create duplicates.
-- ============================================================================

-- Default EXPENSE categories (includes Kaggle dataset categories + core finance categories)
MERGE INTO CATEGORIES c
USING (SELECT 'Food' AS category_name, 'EXPENSE' AS category_type, 'Meals, groceries, snacks, dining out' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Transportation' AS category_name, 'EXPENSE' AS category_type, 'Metro, bus, train, auto, cab, fuel' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Household' AS category_name, 'EXPENSE' AS category_type, 'Rent, home supplies, furniture, maintenance' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Apparel' AS category_name, 'EXPENSE' AS category_type, 'Clothing, footwear, accessories' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Social Life' AS category_name, 'EXPENSE' AS category_type, 'Outings, movies, games, social events' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Education' AS category_name, 'EXPENSE' AS category_type, 'Tuition, exam fees, courses, academic expenses' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Self-development' AS category_name, 'EXPENSE' AS category_type, 'Books, training, personal growth' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Beauty' AS category_name, 'EXPENSE' AS category_type, 'Personal care, grooming, toiletries' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Gift' AS category_name, 'EXPENSE' AS category_type, 'Gifts and celebrations' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Shopping' AS category_name, 'EXPENSE' AS category_type, 'General retail and online shopping' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Healthcare' AS category_name, 'EXPENSE' AS category_type, 'Medical bills, pharmacy, checkups' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Entertainment' AS category_name, 'EXPENSE' AS category_type, 'Streaming, recreation, hobbies' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Rent' AS category_name, 'EXPENSE' AS category_type, 'Monthly housing rent' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Electricity Bills' AS category_name, 'EXPENSE' AS category_type, 'Electricity, water, internet utilities' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Other' AS category_name, 'EXPENSE' AS category_type, 'Miscellaneous expenses and transfers' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Groceries' AS category_name, 'EXPENSE' AS category_type, 'Supermarket, fresh produce, pantry essentials' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Electricity' AS category_name, 'EXPENSE' AS category_type, 'Monthly electricity charges' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Bills' AS category_name, 'EXPENSE' AS category_type, 'Internet, mobile, water, utility bills' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Travel' AS category_name, 'EXPENSE' AS category_type, 'Flights, hotels, trips, vacation expenses' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Personal Care' AS category_name, 'EXPENSE' AS category_type, 'Wellness, salon, hygiene, fitness' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Subscriptions' AS category_name, 'EXPENSE' AS category_type, 'Software, media, cloud, recurring plans' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Other Expenses' AS category_name, 'EXPENSE' AS category_type, 'General uncategorised expenses' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

-- Default INCOME categories
MERGE INTO CATEGORIES c
USING (SELECT 'Salary' AS category_name, 'INCOME' AS category_type, 'Monthly employment salary' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Allowance' AS category_name, 'INCOME' AS category_type, 'Family allowance or stipend' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Freelancing' AS category_name, 'INCOME' AS category_type, 'Freelance projects and consulting' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Business' AS category_name, 'INCOME' AS category_type, 'Business revenue and client income' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Scholarship' AS category_name, 'INCOME' AS category_type, 'Academic grants and scholarships' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Investment Income' AS category_name, 'INCOME' AS category_type, 'Dividends, interest, capital gains' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Gift' AS category_name, 'INCOME' AS category_type, 'Monetary gifts received' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Petty cash' AS category_name, 'INCOME' AS category_type, 'Cashback, refunds, small inflows' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

MERGE INTO CATEGORIES c
USING (SELECT 'Other Income' AS category_name, 'INCOME' AS category_type, 'Reimbursements and miscellaneous income' AS description FROM DUAL) s
ON (c.user_id IS NULL AND UPPER(c.category_name) = UPPER(s.category_name) AND c.category_type = s.category_type)
WHEN NOT MATCHED THEN INSERT (user_id, category_name, category_type, description) VALUES (NULL, s.category_name, s.category_type, s.description);

COMMIT;
