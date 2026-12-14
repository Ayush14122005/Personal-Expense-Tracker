# Testing & Verification Report

## Summary of Executed Checks
All automated unit, service, validation, export, and production-build checks listed below were **actually executed** after the final Phase 5 edits.

| Suite | Command | Result | Notes |
|---|---|---|---|
| Python ETL & Analysis | `python -m unittest discover -s python -p "test_*.py" -v` | **4 / 4 passed** (`0.126s`) | Verified duplicate-column CSV handling, month-first date parsing, currency isolation, and Kaggle dataset summaries. |
| Backend Automated Suite | `cd backend && npm test` | **19 / 19 passed** (`1554.28ms`) | Covers input validators, Oracle error mapping, cookie auth, category/account ownership, Phase 4 budget/alert/intelligence/goal/savings/recurring math, CSV/XLSX/PDF exports, and rate limiting. Model layer mocked for offline isolation. |
| Frontend Helper Suite | `cd frontend && npm test` | **3 / 3 passed** (`357.09ms`) | Verified `formatMonthLabel`, zero-baseline guard in `computePercentageChange`, and prior-period windows. |
| Frontend Production Build | `cd frontend && npm run build` | **Passed** (`2143 modules`, `3.09s`) | Route-level `React.lazy()` code splitting reduced entry chunk `index.js` from `900.41 kB` to `83.48 kB` (`30.15 kB` gzip). |

## Unverified / Blocked Integration Tests (Environment Limitation)
* **Live Oracle SQL Database Integration:** Port `1521` on `localhost` is not listening, no Oracle Windows service or Docker runtime is installed on this host, and `.env` has not been created yet. Consequently, **live Oracle SQL DDL execution, live JDBC/oracledb CRUD queries, live scheduler runs, and live authenticated browser E2E walkthroughs against Oracle** could not be executed in this environment.
* **Action Required:** Configure Oracle DB and `.env`, execute `@database/setup.sql`, start backend (`npm run dev`) and frontend (`npm start`), and run end-to-end verification in the browser.
