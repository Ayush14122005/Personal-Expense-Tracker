# System Architecture

## High-Level Architecture

```text
+-----------------------------------------------------------------------+
|                       React.js + Vite SPA (Port 3000)                 |
|  Auth (Login/Register) | Dashboard | Analytics (Recharts) | Budgets   |
|  Transactions/Income/Expenses | Goals & Savings | Recurring | Reports |
+-----------------------------------+-----------------------------------+
                                    | HTTPS / REST JSON + Blobs
                                    | (HttpOnly Cookie / Bearer JWT)
                                    v
+-----------------------------------------------------------------------+
|                    Node.js + Express.js API (Port 5000)               |
|  Helmet | CORS | Rate Limiter | Auth Middleware | Input Validators    |
|  Controllers -> Services -> Parameterized Oracle Models               |
|  Hourly Recurring Scheduler | CSV / XLSX (ExcelJS) / PDF (PDFKit)     |
+-----------------------------------+-----------------------------------+
                                    | node-oracledb (Thin Mode / Pool)
                                    v
+-----------------------------------------------------------------------+
|                         Oracle SQL Database                           |
|  USERS | CATEGORIES | ACCOUNTS | TRANSACTIONS | MONTHLY_BUDGETS       |
|  BUDGET_ALERTS | FINANCIAL_GOALS | GOAL_CONTRIBUTIONS | SAVINGS_TARGETS|
|  RECURRING_TRANSACTIONS | RECURRING_EXECUTIONS | Views & Procedures    |
+-----------------------------------------------------------------------+
                                    ^
                                    | CSV Cleaning & CLI Seeder
+-----------------------------------+-----------------------------------+
|                   Python Data Pipeline (Pandas / NumPy)               |
|  data_cleaning.py -> cleaned_transactions.csv & validation_report.csv |
|  expense_analysis.py -> monthly / category / account summary CSVs     |
+-----------------------------------------------------------------------+
```

## Layer Responsibilities
1. **Presentation Layer (`frontend/`):** React 18 SPA with lazy-loaded route chunks, Context API (`AuthContext`, `ThemeContext`, `ToastContext`), Axios client with session-expiry handling, and Recharts visualizations.
2. **Application & API Layer (`backend/`):** Modular `routes -> controllers -> services -> models` separation. All business rules, ownership checks, alert evaluations, statistical analysis, and export formatting live in `services/` and `utils/`.
3. **Persistence Layer (`database/`):** Third-Normal-Form Oracle SQL schema with identity primary keys, foreign keys, `CHECK` constraints, functional unique indexes, triggers, views, and PL/SQL procedures.
4. **Offline Data Processing (`python/`):** Handles raw Kaggle CSV ingestion with duplicate headers, mixed date formats, and currency isolation.
