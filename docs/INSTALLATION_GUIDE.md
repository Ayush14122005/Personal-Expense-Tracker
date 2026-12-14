# Installation Guide

## Prerequisites
- **Node.js** v18+ (tested on Node `v26.13.0` / npm `11.20.0`)
- **Python** 3.10+ with `pandas`, `numpy`, `pytest`
- **Oracle Database** (Oracle XE 21c, Oracle 19c, Oracle 23ai Free, or Oracle Autonomous Database)

## 1. Environment Variables
Copy `.env.example` to `.env` inside `Personal_Expense_Tracker/`:
```bash
cp .env.example .env
```
Update `.env` with real values:
- `ORACLE_USER`
- `ORACLE_PASSWORD`
- `ORACLE_CONNECT_STRING` (e.g., `localhost:1521/XEPDB1`)
- `JWT_SECRET` (at least 32 random characters; mandatory in production)
- `CORS_ORIGIN` (e.g., `http://localhost:3000`)

## 2. Oracle SQL Database Setup
### Fresh Installation
From `Personal_Expense_Tracker/database/`:
```bash
sqlplus <ORACLE_USER>/<ORACLE_PASSWORD>@<ORACLE_CONNECT_STRING> @setup.sql
```
### Upgrading an Existing Phase 1 Database
```bash
sqlplus <ORACLE_USER>/<ORACLE_PASSWORD>@<ORACLE_CONNECT_STRING> @migrate_phase1_to_phase4.sql
```

## 3. Python Data Pipeline
```bash
cd Personal_Expense_Tracker/python
pip install -r requirements.txt
python data_cleaning.py
python expense_analysis.py
```

### Optional: Seed Cleaned Kaggle Data into Oracle
```bash
cd Personal_Expense_Tracker/backend
node scripts/importCsvToOracle.js your_email@example.com "YourStrongPass123" "Your Name"
```

## 4. Backend Server
```bash
cd Personal_Expense_Tracker/backend
npm install
npm test
npm run dev
```
Backend runs at `http://localhost:5000` (`GET /api/health`).

## 5. Frontend Application
```bash
cd Personal_Expense_Tracker/frontend
npm install
npm test
npm start
```
Frontend runs at `http://localhost:3000`.

## 6. Production Build
```bash
cd Personal_Expense_Tracker/frontend
npm run build
```
