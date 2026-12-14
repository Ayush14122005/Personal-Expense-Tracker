# Deployment Guide

This guide prepares **Personal Expense Tracker and Budget Dashboard** for production deployment without incurring charges or deploying automatically.

## 1. Oracle SQL Database
Choose one of:
- **Oracle Autonomous Database (Always Free Tier / Cloud)** — Use wallet or mTLS/TLS connection string (`ORACLE_CONNECT_STRING`, `ORACLE_USER`, `ORACLE_PASSWORD`).
- **Oracle Database XE 21c / 23ai Free on VPS / Docker** — Expose listener port `1521` privately to the backend host (never expose `1521` publicly to the internet without firewall restrictions).

Run the database setup script once on the target schema:
```bash
cd database
sqlplus <ORACLE_USER>/<ORACLE_PASSWORD>@<ORACLE_CONNECT_STRING> @setup.sql
```

## 2. Backend Deployment (Render / Railway / VPS)
A Render Blueprint is provided at [`render.yaml`](../render.yaml).
Configure these environment variables on your Node.js host:
- `NODE_ENV=production`
- `PORT=5000` (or platform-assigned `PORT`)
- `CORS_ORIGIN=https://your-frontend-domain.vercel.app`
- `JWT_SECRET=<strong-random-string-at-least-32-chars>`
- `JWT_EXPIRES_IN=7d`
- `ORACLE_USER=<db_user>`
- `ORACLE_PASSWORD=<db_password>`
- `ORACLE_CONNECT_STRING=<host:1521/service_or_tns_alias>`

Start command: `cd backend && npm install --omit=dev && npm start`
Health check endpoint: `GET /api/health`

## 3. Frontend Deployment (Vercel / Netlify)
SPA fallback configurations are included at:
- [`frontend/vercel.json`](../frontend/vercel.json)
- [`frontend/netlify.toml`](../frontend/netlify.toml)

Build settings:
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variable:** `VITE_API_URL=https://your-backend-domain.onrender.com/api`

## 4. Post-Deployment Verification Checklist
1. Visit `https://<backend-url>/api/health` → confirm `"database": { "connected": true }`.
2. Open `https://<frontend-url>` → register a new user, verify `/dashboard` loads without console errors.
3. Test Transaction CRUD, Analytics charts, Budget alerts, Goal contributions, and CSV/Excel/PDF report downloads.
4. Confirm a second test user cannot see the first user's records.
