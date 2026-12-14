# Security Audit Report

## Security Controls Implemented & Verified

1. **Authentication & Password Storage:**
   - Passwords hashed with `bcryptjs` (cost factor `10`); plaintext passwords are never persisted or logged.
   - Sessions signed with JWT (`jsonwebtoken`) and stored in `HttpOnly`, `SameSite=Lax` cookies (`Secure` when `NODE_ENV=production`) with Bearer token fallback.
   - `POST /api/auth/logout` clears the session cookie; `401` responses trigger automatic client session cleanup.
   - `backend/config/env.js` **fails fast** on startup if `NODE_ENV=production` and `JWT_SECRET` is missing or shorter than 32 characters.

2. **Authorization & Multi-User Data Isolation:**
   - All protected routes enforce `authenticateToken` middleware.
   - `userId` is always derived from the verified JWT payload (`req.user.userId`)—never trusted from request body/query parameters.
   - Every SQL `SELECT`, `UPDATE`, and `DELETE` on `ACCOUNTS`, `TRANSACTIONS`, `MONTHLY_BUDGETS`, `BUDGET_ALERTS`, `FINANCIAL_GOALS`, `GOAL_CONTRIBUTIONS`, `SAVINGS_TARGETS`, and `RECURRING_TRANSACTIONS` scopes by `user_id = :userId`.
   - System default categories (`user_id IS NULL`) cannot be edited or deleted (`403`).

3. **SQL Injection & Input Validation:**
   - All Oracle SQL queries use parameterized bind variables (`:userId`, `:amount`, etc.).
   - Dynamic `ORDER BY` fields are strictly whitelisted (`sortBy` -> `t.amount` | `t.transaction_date`, `sortOrder` -> `ASC` | `DESC`).
   - Request bodies validated in `backend/utils/validators.js` (positive finite amounts, valid dates, valid currencies, length limits, category type matching).

4. **API Hardening & Export Safety:**
   - `helmet()` security headers enabled.
   - `cors()` restricted via `CORS_ORIGIN` with `credentials: true`.
   - `express.json({ limit: '1mb' })` payload limit.
   - Sliding-window rate limiter (`backend/middleware/rateLimiter.js`) protects `/api/auth/login` and `/api/auth/register` (30 requests / 15 min) and general `/api` routes (600 requests / 15 min).
   - Spreadsheet formula-injection neutralization (`'=` prefixing) applied in `backend/utils/exportFormatters.js` for CSV and Excel exports.
   - Internal stack traces suppressed in HTTP responses when `NODE_ENV=production`.

5. **Environment & Repository Hygiene:**
   - `.gitignore` excludes `.env`, `.env.local`, `*.ora`, `wallet/`, `node_modules/`, `frontend/dist/`, and `__pycache__/`.
   - CLI seed script (`backend/scripts/importCsvToOracle.js`) requires explicit CLI password argument (no hardcoded default password).

## Remaining Risks & Operational Notes
- **In-Memory Rate Limiter:** Single-instance memory store; if horizontally scaling across multiple Node processes behind a load balancer, replace with a Redis-backed rate limiter store.
- **Password Recovery:** Self-service email password reset is not yet implemented (documented in `FUTURE_SCOPE.md`).
- **HTTPS Termination:** Ensure TLS/HTTPS is enabled at the reverse proxy/hosting layer (Render, Railway, Nginx, Vercel) so `Secure` cookies operate properly in production.
