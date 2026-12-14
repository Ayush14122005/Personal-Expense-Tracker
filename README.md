# Personal Expense Tracker and Budget Dashboard

A complete, modular full-stack **Personal Finance Management, Analytics, and Budget Intelligence** platform built with **React.js**, **Recharts**, **Node.js / Express.js**, **Oracle SQL**, and **Python (Pandas & NumPy)**.

---

## Project Overview
Managing daily finances across disconnected notes or spreadsheets leads to missed expenses, overspent budgets, and unclear savings progress. This system centralizes transaction tracking, multi-chart financial analytics, overall/category budget monitoring, smart threshold alerts, statistical anomaly analysis, financial goals, savings planning, recurring transactions, and CSV/Excel/PDF reporting in one user-isolated platform.

### Core Objectives
- Maintain normalized income and expense records in Oracle SQL.
- Support full transaction CRUD with search, multi-filter, sorting, and pagination.
- Visualize financial behavior with 6 KPI cards and 8 interactive Recharts visualizations.
- Monitor budgets with Safe/Warning/Critical/Exceeded thresholds and deduplicated alerts.
- Provide statistical spending analysis, advisory recommendations, goal tracking, savings planning, recurring rules, and exportable reports.

---

## Technology Stack
| Layer | Technologies |
|---|---|
| Frontend | React.js 18, Vite, React Router DOM, Axios, Recharts, Lucide React, CSS3 Design Tokens |
| Backend | Node.js, Express.js, `oracledb` (Thin Mode), `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `exceljs`, `pdfkit` |
| Database | Oracle SQL (12c+ / 19c / 21c XE / 23ai Free) + Built-in Local SQLite (`node:sqlite` Oracle-compatible fallback for zero-setup VS Code run) |
| Data Processing | Python, Pandas, NumPy, `unittest` |

---

## System Architecture & Repository Layout
See [`docs/SYSTEM_ARCHITECTURE.md`](docs/SYSTEM_ARCHITECTURE.md) for the full architecture diagram.

```text
Personal_Expense_Tracker/
├── frontend/                  # React SPA (lazy-loaded routes, light/dark themes)
│   ├── src/
│   │   ├── components/        # Reusable UI + 8 Recharts components + Phase 4 widgets
│   │   ├── context/           # AuthContext, ThemeContext, ToastContext
│   │   ├── hooks/             # useDebounce
│   │   ├── layouts/           # Sidebar + Navbar MainLayout
│   │   ├── pages/             # Dashboard, Transactions, Income, Expenses, Categories, Accounts,
│   │   │                      # Analytics, Budgets, Performance, Analysis, Recommendations,
│   │   │                      # Goals, Savings, Recurring, Reminders, Alerts, Reports, Settings
│   │   ├── services/          # Axios API modules
│   │   ├── styles/            # global.css CSS variable tokens
│   │   └── utils/             # Formatters & analytics helpers
│   ├── vercel.json
│   └── netlify.toml
├── backend/                   # Express REST API + Oracle connection pool
│   ├── config/                # env.js (fail-fast prod JWT check) & db.js
│   ├── controllers/           # Thin HTTP handlers
│   ├── middleware/            # authMiddleware (HttpOnly cookie + Bearer), rateLimiter, errorHandler
│   ├── models/                # Parameterized Oracle SQL queries
│   ├── routes/                # REST endpoints
│   ├── scripts/               # importCsvToOracle.js CLI loader
│   ├── services/              # Business rules, alert engine, intelligence, scheduler, exports
│   ├── tests/                 # Automated Node test suites (backend, phase4, phase5)
│   └── utils/                 # ApiError, asyncHandler, validators, exportFormatters
├── database/
│   ├── setup.sql              # Master fresh Oracle install script
│   ├── migrate_phase1_to_phase4.sql # Safe idempotent non-destructive upgrade script
│   ├── schema.sql
│   ├── indexes.sql
│   ├── procedures.sql
│   └── seed.sql
├── python/                    # Kaggle CSV cleaning & analysis pipeline
├── data/                      # kaggle_expenses.csv + processed CSV outputs
├── docs/                      # Complete Phase 5 technical & user documentation
├── screenshots/               # Real UI screenshots directory
├── render.yaml                # Render deployment blueprint
├── .env.example
├── .gitignore
└── README.md
```

---

## Implemented Modules (Phases 1–5)
- **Authentication & Security:** `/login` and `/register` with password strength checks, visibility toggles, `rememberMe` (`30d`), `HttpOnly` cookie + JWT auth, `/api/auth/logout`, rate limiting, and strict per-user SQL isolation.
- **Dashboard & Analytics (`/dashboard`, `/analytics`):** 6 KPI cards with safe prior-period comparison deltas + 8 interactive Recharts visualizations (Monthly Income vs Expenses, Expense Category Donut, Income Category Donut, Monthly Savings Trend, Account-Wise Expense Bar, Daily Spending Trend, Horizontal Category Comparison, Income vs Expense Distribution).
- **Transactions, Income & Expenses (`/transactions`, `/income`, `/expenses`):** 10-column ledger, search by description/ID, date/category/subcategory/account/type/currency/amount-range filters, sorting, page-size selection, pagination, details modal, and CRUD.
- **Categories & Accounts (`/categories`, `/accounts`):** Custom categories with usage counts + duplicate protection; accounts (`Cash`, `Bank Account`, `Savings Account`, `Credit Card`, `Digital Wallet`, `Other`) with currency-isolated balance calculation (`Opening Balance + Income - Expenses`) and per-account history.
- **Budgets, Smart Alerts & Intelligence (`/budgets`, `/budgets/manage`, `/budgets/performance`, `/alerts`, `/spending-analysis`, `/recommendations`):** Overall & category monthly budgets, Safe/Warning/Critical/Exceeded progress bars, deduplicated 70%/90%/100% threshold alerts, MoM performance comparison, statistical `Mean + 2σ` variance detection, and advisory recommendations.
- **Goals, Savings, Recurring & Reminders (`/goals`, `/savings`, `/recurring`, `/reminders`):** Separate goal contribution tracking, monthly savings targets, duplicate-safe recurring automation (`RECURRING_EXECUTIONS`), and bill reminder statuses.
- **Reports & Exports (`/reports`):** Filtered Transactions, Monthly, Category, and Budget reports with **CSV**, **Excel (.xlsx)**, and **PDF** downloads.

---

## Quick Start in VS Code (Zero-Setup Database Included)
No external Oracle server installation is required to run and test locally. When `ORACLE_*` credentials are not set in `.env`, the backend (`DB_MODE=auto`) automatically initializes a matching **11-table Oracle-compatible Local SQLite database** (`backend/data/expense_tracker.db`) seeded with all default categories and the **277 cleaned Kaggle rows** (`demo@expensetracker.local` / `DemoUser@2026`). Setting `ORACLE_USER`, `ORACLE_PASSWORD`, and `ORACLE_CONNECT_STRING` in `.env` switches seamlessly to live **Oracle SQL**.

```bash
# Run both Backend API (:5000) & Frontend (:3000) with one command from Personal_Expense_Tracker/
npm install
npm start
```
Or press **`F5`** in VS Code (configured via `.vscode/launch.json` & `.vscode/tasks.json`).

For full Oracle SQL setup & deployment instructions, see [`docs/INSTALLATION_GUIDE.md`](docs/INSTALLATION_GUIDE.md).

```bash
# Optional: Initialize live Oracle SQL schema (from database/)
sqlplus <USER>/<PASS>@<HOST:1521/SERVICE> @setup.sql

# 3. Run Python ETL & tests
cd python && pip install -r requirements.txt
python data_cleaning.py && python expense_analysis.py
python -m unittest discover -s . -p "test_*.py" -v

# 4. Run Backend tests & server
cd ../backend && npm install && npm test && npm run dev

# 5. Run Frontend tests, dev server, and production build
cd ../frontend && npm install && npm test && npm start
npm run build
```

---

## Documentation Index
- [`docs/PROJECT_OVERVIEW.md`](docs/PROJECT_OVERVIEW.md)
- [`docs/SYSTEM_ARCHITECTURE.md`](docs/SYSTEM_ARCHITECTURE.md)
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md)
- [`docs/api_documentation.md`](docs/api_documentation.md)
- [`docs/INSTALLATION_GUIDE.md`](docs/INSTALLATION_GUIDE.md)
- [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md)
- [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md)
- [`docs/SECURITY_REPORT.md`](docs/SECURITY_REPORT.md)
- [`docs/DEPLOYMENT_GUIDE.md`](docs/DEPLOYMENT_GUIDE.md)
- [`docs/FUTURE_SCOPE.md`](docs/FUTURE_SCOPE.md)

---

## Screenshots
Actual screenshots can be placed in [`screenshots/`](screenshots/README.md) after connecting a live Oracle database instance.

## Limitations & Future Scope
See [`docs/FUTURE_SCOPE.md`](docs/FUTURE_SCOPE.md) and [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md) for current Oracle environment prerequisites and planned enhancements (Power BI DirectQuery, FX conversion, email/push alerts, and password recovery).
