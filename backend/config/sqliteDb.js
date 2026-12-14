const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

const DEFAULT_DB_PATH = path.resolve(__dirname, '../data/expense_tracker.db');
const CLEANED_CSV_PATH = path.resolve(__dirname, '../../data/processed/cleaned_transactions.csv');

let sqliteInstance = null;
let currentDbPath = null;

const SQLITE_SCHEMA_SQL = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS USERS (
  user_id       INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name     TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS CATEGORIES (
  category_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NULL,
  category_name TEXT NOT NULL,
  category_type TEXT NOT NULL CHECK (category_type IN ('INCOME', 'EXPENSE')),
  description   TEXT NULL,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ACCOUNTS (
  account_id      INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL,
  account_name    TEXT NOT NULL,
  account_type    TEXT NOT NULL,
  currency        TEXT NOT NULL DEFAULT 'INR',
  opening_balance REAL NOT NULL DEFAULT 0,
  description     TEXT NULL,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE,
  UNIQUE (user_id, account_name)
);

CREATE TABLE IF NOT EXISTS TRANSACTIONS (
  transaction_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          INTEGER NOT NULL,
  account_id       INTEGER NOT NULL,
  category_id      INTEGER NOT NULL,
  transaction_date TEXT NOT NULL,
  description      TEXT NOT NULL,
  subcategory      TEXT NULL,
  amount           REAL NOT NULL CHECK (amount > 0),
  currency         TEXT NOT NULL DEFAULT 'INR',
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('INCOME', 'EXPENSE')),
  notes            TEXT NULL,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES ACCOUNTS(account_id),
  FOREIGN KEY (category_id) REFERENCES CATEGORIES(category_id)
);

CREATE TABLE IF NOT EXISTS MONTHLY_BUDGETS (
  budget_id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id            INTEGER NOT NULL,
  category_id        INTEGER NULL,
  budget_name        TEXT NULL,
  budget_type        TEXT NOT NULL DEFAULT 'CATEGORY' CHECK (budget_type IN ('OVERALL', 'CATEGORY')),
  budget_month       INTEGER NOT NULL CHECK (budget_month BETWEEN 1 AND 12),
  budget_year        INTEGER NOT NULL CHECK (budget_year BETWEEN 2000 AND 2100),
  budget_amount      REAL NOT NULL CHECK (budget_amount > 0),
  currency           TEXT NOT NULL DEFAULT 'INR',
  warning_threshold  REAL NOT NULL DEFAULT 70,
  critical_threshold REAL NOT NULL DEFAULT 90,
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES CATEGORIES(category_id) ON DELETE CASCADE,
  CHECK ((budget_type = 'OVERALL' AND category_id IS NULL) OR (budget_type = 'CATEGORY' AND category_id IS NOT NULL)),
  CHECK (warning_threshold > 0 AND critical_threshold > warning_threshold AND critical_threshold <= 100)
);

CREATE TABLE IF NOT EXISTS BUDGET_ALERTS (
  alert_id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          INTEGER NOT NULL,
  budget_id        INTEGER NULL,
  category_id      INTEGER NULL,
  alert_type       TEXT NOT NULL,
  severity         TEXT NOT NULL CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL', 'EXCEEDED')),
  alert_title      TEXT NOT NULL,
  description      TEXT NOT NULL,
  current_spending REAL NOT NULL DEFAULT 0,
  budget_amount    REAL NOT NULL DEFAULT 0,
  currency         TEXT NOT NULL DEFAULT 'INR',
  threshold_key    TEXT NOT NULL,
  is_read          INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE,
  FOREIGN KEY (budget_id) REFERENCES MONTHLY_BUDGETS(budget_id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES CATEGORIES(category_id) ON DELETE SET NULL,
  UNIQUE (user_id, threshold_key)
);

CREATE TABLE IF NOT EXISTS FINANCIAL_GOALS (
  goal_id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id              INTEGER NOT NULL,
  goal_name            TEXT NOT NULL,
  target_amount        REAL NOT NULL CHECK (target_amount > 0),
  current_saved_amount REAL NOT NULL DEFAULT 0 CHECK (current_saved_amount >= 0),
  target_date          TEXT NULL,
  currency             TEXT NOT NULL DEFAULT 'INR',
  goal_description     TEXT NULL,
  goal_status          TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (goal_status IN ('ACTIVE', 'COMPLETED', 'PAUSED')),
  created_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS GOAL_CONTRIBUTIONS (
  contribution_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  goal_id           INTEGER NOT NULL,
  user_id           INTEGER NOT NULL,
  amount            REAL NOT NULL CHECK (amount > 0),
  contribution_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  notes             TEXT NULL,
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (goal_id) REFERENCES FINANCIAL_GOALS(goal_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS SAVINGS_TARGETS (
  target_id     INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL,
  target_month  INTEGER NOT NULL CHECK (target_month BETWEEN 1 AND 12),
  target_year   INTEGER NOT NULL CHECK (target_year BETWEEN 2000 AND 2100),
  target_amount REAL NOT NULL CHECK (target_amount > 0),
  currency      TEXT NOT NULL DEFAULT 'INR',
  notes         TEXT NULL,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS RECURRING_TRANSACTIONS (
  recurring_id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id             INTEGER NOT NULL,
  account_id          INTEGER NOT NULL,
  category_id         INTEGER NOT NULL,
  description         TEXT NOT NULL,
  amount              REAL NOT NULL CHECK (amount > 0),
  currency            TEXT NOT NULL DEFAULT 'INR',
  transaction_type    TEXT NOT NULL CHECK (transaction_type IN ('INCOME', 'EXPENSE')),
  frequency           TEXT NOT NULL CHECK (frequency IN ('DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY')),
  start_date          TEXT NOT NULL,
  end_date            TEXT NULL,
  next_execution_date TEXT NOT NULL,
  last_executed_at    TEXT NULL,
  is_active           INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  is_bill_reminder    INTEGER NOT NULL DEFAULT 0 CHECK (is_bill_reminder IN (0, 1)),
  reminder_status     TEXT NOT NULL DEFAULT 'UPCOMING' CHECK (reminder_status IN ('UPCOMING', 'PAID', 'OVERDUE', 'DISMISSED')),
  notes               TEXT NULL,
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES ACCOUNTS(account_id),
  FOREIGN KEY (category_id) REFERENCES CATEGORIES(category_id)
);

CREATE TABLE IF NOT EXISTS RECURRING_EXECUTIONS (
  execution_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  recurring_id   INTEGER NOT NULL,
  user_id        INTEGER NOT NULL,
  transaction_id INTEGER NULL,
  scheduled_date TEXT NOT NULL,
  executed_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (recurring_id) REFERENCES RECURRING_TRANSACTIONS(recurring_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE,
  FOREIGN KEY (transaction_id) REFERENCES TRANSACTIONS(transaction_id) ON DELETE SET NULL,
  UNIQUE (recurring_id, scheduled_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_budgets_user_cat_period
  ON MONTHLY_BUDGETS (user_id, COALESCE(category_id, 0), budget_month, budget_year, currency);

CREATE UNIQUE INDEX IF NOT EXISTS uq_savings_target_user_period
  ON SAVINGS_TARGETS (user_id, target_month, target_year, currency);

CREATE INDEX IF NOT EXISTS idx_tx_user_date ON TRANSACTIONS (user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_tx_user_cat  ON TRANSACTIONS (user_id, category_id);
CREATE INDEX IF NOT EXISTS idx_tx_user_acc  ON TRANSACTIONS (user_id, account_id);
CREATE INDEX IF NOT EXISTS idx_cat_user     ON CATEGORIES (user_id, category_type);
CREATE INDEX IF NOT EXISTS idx_alerts_user  ON BUDGET_ALERTS (user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rec_due      ON RECURRING_TRANSACTIONS (is_active, next_execution_date);
`;

const DEFAULT_CATEGORIES = [
  // EXPENSE categories (matching database/seed.sql + Kaggle dataset)
  ['Food', 'EXPENSE', 'Meals, dining out, snacks, groceries'],
  ['Groceries', 'EXPENSE', 'Supermarket and fresh produce purchases'],
  ['Transportation', 'EXPENSE', 'Metro, fuel, cab rides, train and bus fares'],
  ['Household', 'EXPENSE', 'Home essentials, repairs, furnishings'],
  ['Apparel', 'EXPENSE', 'Clothing, footwear, and accessories'],
  ['Social Life', 'EXPENSE', 'Social outings, events, and meetups'],
  ['Education', 'EXPENSE', 'Tuition fees, books, online courses'],
  ['Self-development', 'EXPENSE', 'Skill building, workshops, personal growth'],
  ['Beauty', 'EXPENSE', 'Salon, grooming, cosmetics'],
  ['Gift', 'EXPENSE', 'Gifts given to family and friends'],
  ['Shopping', 'EXPENSE', 'Retail purchases and online shopping'],
  ['Healthcare', 'EXPENSE', 'Medical bills, pharmacy, health checkups'],
  ['Entertainment', 'EXPENSE', 'Movies, streaming, games, hobbies'],
  ['Rent', 'EXPENSE', 'House or apartment monthly rent'],
  ['Electricity Bills', 'EXPENSE', 'Electricity, water, internet, mobile utility bills'],
  ['Bills', 'EXPENSE', 'General recurring utility and service bills'],
  ['Travel', 'EXPENSE', 'Trips, hotels, flights, vacation costs'],
  ['Personal Care', 'EXPENSE', 'Fitness, wellness, and personal care items'],
  ['Subscriptions', 'EXPENSE', 'Software, streaming, and membership renewals'],
  ['Other', 'EXPENSE', 'Miscellaneous or uncategorised expenses'],
  // INCOME categories
  ['Salary', 'INCOME', 'Monthly payroll and employment salary'],
  ['Allowance', 'INCOME', 'Regular allowance or family support'],
  ['Freelancing', 'INCOME', 'Contract and freelance project earnings'],
  ['Business', 'INCOME', 'Business profits and sales receipts'],
  ['Scholarship', 'INCOME', 'Academic scholarships, stipends, and grants'],
  ['Investment Income', 'INCOME', 'Dividends, interest, and capital returns'],
  ['Gift', 'INCOME', 'Monetary gifts received'],
  ['Petty cash', 'INCOME', 'Small cash reimbursements and petty cash inflows'],
  ['Other', 'INCOME', 'Miscellaneous income sources'],
];

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

function seedDefaultCategories(db) {
  const checkStmt = db.prepare(
    'SELECT category_id FROM CATEGORIES WHERE user_id IS NULL AND LOWER(category_name) = LOWER(?) AND category_type = ?'
  );
  const insertStmt = db.prepare(
    'INSERT INTO CATEGORIES (user_id, category_name, category_type, description) VALUES (NULL, ?, ?, ?)'
  );
  for (const [name, type, desc] of DEFAULT_CATEGORIES) {
    const existing = checkStmt.get(name, type);
    if (!existing) {
      insertStmt.run(name, type, desc);
    }
  }
}

function seedDemoAccountIfEmpty(db) {
  const userCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM USERS').get();
  if (Number(userCountRow.cnt) > 0) {
    return;
  }

  // Create default local demo account pre-loaded with the real cleaned Kaggle dataset
  const demoPasswordHash = bcrypt.hashSync('DemoUser@2026', 10);
  const userRow = db
    .prepare(
      `INSERT INTO USERS (full_name, email, password_hash)
       VALUES (?, ?, ?)
       RETURNING user_id`
    )
    .get('Ayush Sharma (Kaggle Demo)', 'demo@expensetracker.local', demoPasswordHash);

  const demoUserId = userRow.user_id;

  // Create Kaggle dataset accounts with documented balances
  const cubRow = db
    .prepare(
      `INSERT INTO ACCOUNTS (user_id, account_name, account_type, currency, opening_balance, description)
       VALUES (?, ?, ?, ?, ?, ?)
       RETURNING account_id`
    )
    .get(
      demoUserId,
      'CUB - online payment',
      'Bank Account',
      'INR',
      50000,
      'Primary digital bank account from Kaggle dataset (276 INR rows)'
    );

  const cashRow = db
    .prepare(
      `INSERT INTO ACCOUNTS (user_id, account_name, account_type, currency, opening_balance, description)
       VALUES (?, ?, ?, ?, ?, ?)
       RETURNING account_id`
    )
    .get(
      demoUserId,
      'Cash',
      'Cash',
      'USD',
      200,
      'Cash wallet from Kaggle dataset (1 USD expense row)'
    );

  const accountMap = new Map([
    ['CUB - online payment', cubRow.account_id],
    ['Cash', cashRow.account_id],
  ]);

  const findCat = db.prepare(
    'SELECT category_id FROM CATEGORIES WHERE (user_id IS NULL OR user_id = ?) AND LOWER(category_name) = LOWER(?) AND category_type = ? LIMIT 1'
  );
  const insertCat = db.prepare(
    'INSERT INTO CATEGORIES (user_id, category_name, category_type, description) VALUES (NULL, ?, ?, ?) RETURNING category_id'
  );

  function resolveCategoryId(catName, txType) {
    const row = findCat.get(demoUserId, catName, txType);
    if (row) return row.category_id;
    const inserted = insertCat.get(catName, txType, `Auto-created from Kaggle dataset (${txType})`);
    return inserted.category_id;
  }

  // Seed all 277 cleaned Kaggle rows if cleaned_transactions.csv is present
  if (fs.existsSync(CLEANED_CSV_PATH)) {
    const raw = fs.readFileSync(CLEANED_CSV_PATH, 'utf8');
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length > 1) {
      const headers = parseCsvLine(lines[0]).map((h) => h.trim());
      const colIdx = Object.fromEntries(headers.map((h, i) => [h, i]));

      const insertTx = db.prepare(
        `INSERT INTO TRANSACTIONS (
           user_id, account_id, category_id, transaction_date,
           description, subcategory, amount, currency, transaction_type, notes
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      db.exec('BEGIN');
      try {
        for (let i = 1; i < lines.length; i += 1) {
          const vals = parseCsvLine(lines[i]);
          if (vals.length < headers.length) continue;

          const rawDate = (vals[colIdx.transaction_date] || '').trim();
          const isoDate = rawDate.includes('T')
            ? rawDate
            : rawDate.replace(' ', 'T') + (rawDate.length === 10 ? 'T00:00:00.000Z' : '.000Z');
          const accountName = (vals[colIdx.account] || 'CUB - online payment').trim();
          const categoryName = (vals[colIdx.category] || 'Other').trim();
          const subcategory = (vals[colIdx.subcategory] || 'General').trim();
          const description = (vals[colIdx.description] || categoryName).trim().slice(0, 250);
          const txType = (vals[colIdx.transaction_type] || 'EXPENSE').trim().toUpperCase();
          const amount = Number(vals[colIdx.amount]);
          const currency = (vals[colIdx.currency] || 'INR').trim().toUpperCase();
          const notes = (vals[colIdx.notes] || '').trim() || null;

          if (!Number.isFinite(amount) || amount <= 0) continue;

          let accountId = accountMap.get(accountName);
          if (!accountId) {
            const createdAcc = db
              .prepare(
                `INSERT INTO ACCOUNTS (user_id, account_name, account_type, currency, opening_balance)
                 VALUES (?, ?, ?, ?, 0) RETURNING account_id`
              )
              .get(demoUserId, accountName, 'Other', currency);
            accountId = createdAcc.account_id;
            accountMap.set(accountName, accountId);
          }

          const categoryId = resolveCategoryId(categoryName, txType);
          insertTx.run(
            demoUserId,
            accountId,
            categoryId,
            isoDate,
            description,
            subcategory,
            amount,
            currency,
            txType,
            notes
          );
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    }
  }

  // Seed historical Kaggle-period budgets (Feb 2022) + current month budgets so Phase 4 Budget Dashboard shows real comparisons immediately
  const now = new Date();
  const curMonth = now.getUTCMonth() + 1;
  const curYear = now.getUTCFullYear();
  const foodCatId = resolveCategoryId('Food', 'EXPENSE');
  const householdCatId = resolveCategoryId('Household', 'EXPENSE');
  const transportCatId = resolveCategoryId('Transportation', 'EXPENSE');

  const insertBudget = db.prepare(
    `INSERT OR IGNORE INTO MONTHLY_BUDGETS (
       user_id, category_id, budget_name, budget_type, budget_month, budget_year,
       budget_amount, currency, warning_threshold, critical_threshold
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 'INR', 70, 90)`
  );

  // Historical Feb 2022 (Kaggle dataset peak activity)
  insertBudget.run(demoUserId, null, 'Feb 2022 Overall Monthly Cap', 'OVERALL', 2, 2022, 20000);
  insertBudget.run(demoUserId, foodCatId, 'Feb 2022 Food & Dining', 'CATEGORY', 2, 2022, 4000);
  insertBudget.run(demoUserId, householdCatId, 'Feb 2022 Household', 'CATEGORY', 2, 2022, 3500);
  insertBudget.run(demoUserId, transportCatId, 'Feb 2022 Transportation', 'CATEGORY', 2, 2022, 2000);

  // Current month ready-to-track budgets
  if (!(curYear === 2022 && curMonth === 2)) {
    insertBudget.run(demoUserId, null, 'Monthly Overall Cap', 'OVERALL', curMonth, curYear, 20000);
    insertBudget.run(demoUserId, foodCatId, 'Food & Dining Limit', 'CATEGORY', curMonth, curYear, 5000);
    insertBudget.run(demoUserId, transportCatId, 'Commute & Transport Limit', 'CATEGORY', curMonth, curYear, 2500);
  }

  // Sample Financial Goal & Contribution
  const goalRow = db
    .prepare(
      `INSERT INTO FINANCIAL_GOALS (
         user_id, goal_name, target_amount, current_saved_amount, target_date, currency, goal_description, goal_status
       ) VALUES (?, ?, ?, ?, ?, 'INR', ?, 'ACTIVE')
       RETURNING goal_id`
    )
    .get(
      demoUserId,
      'Emergency Reserve Fund',
      50000,
      15000,
      '2027-06-30T00:00:00.000Z',
      '6-month liquid reserve target tracked separately from daily expenses'
    );

  db.prepare(
    `INSERT INTO GOAL_CONTRIBUTIONS (goal_id, user_id, amount, notes)
     VALUES (?, ?, ?, ?)`
  ).run(goalRow.goal_id, demoUserId, 15000, 'Initial emergency fund allocation');

  // Sample Savings Target for Feb 2022 & current month
  db.prepare(
    `INSERT OR IGNORE INTO SAVINGS_TARGETS (user_id, target_month, target_year, target_amount, currency, notes)
     VALUES (?, 2, 2022, 2500, 'INR', 'Target monthly net savings for Feb 2022')`
  ).run(demoUserId);
  db.prepare(
    `INSERT OR IGNORE INTO SAVINGS_TARGETS (user_id, target_month, target_year, target_amount, currency, notes)
     VALUES (?, ?, ?, 5000, 'INR', 'Current month savings goal')`
  ).run(demoUserId, curMonth, curYear);

  // Sample Bill Reminder & Recurring Salary rule (future next_execution_date so it does not alter Kaggle historical totals)
  const salaryCatId = resolveCategoryId('Salary', 'INCOME');
  const billsCatId = resolveCategoryId('Bills', 'EXPENSE');
  const nextMonthDate = new Date(Date.UTC(curYear, curMonth, 1)).toISOString();

  db.prepare(
    `INSERT INTO RECURRING_TRANSACTIONS (
       user_id, account_id, category_id, description, amount, currency,
       transaction_type, frequency, start_date, next_execution_date, is_active, is_bill_reminder, reminder_status, notes
     ) VALUES (?, ?, ?, ?, ?, 'INR', 'INCOME', 'MONTHLY', ?, ?, 1, 0, 'UPCOMING', ?)`
  ).run(
    demoUserId,
    cubRow.account_id,
    salaryCatId,
    'Monthly Salary Deposit',
    45000,
    nextMonthDate,
    nextMonthDate,
    'Automated monthly salary rule'
  );

  db.prepare(
    `INSERT INTO RECURRING_TRANSACTIONS (
       user_id, account_id, category_id, description, amount, currency,
       transaction_type, frequency, start_date, next_execution_date, is_active, is_bill_reminder, reminder_status, notes
     ) VALUES (?, ?, ?, ?, ?, 'INR', 'EXPENSE', 'MONTHLY', ?, ?, 1, 1, 'UPCOMING', ?)`
  ).run(
    demoUserId,
    cubRow.account_id,
    billsCatId,
    'Fiber Internet & Electricity Bill',
    1850,
    nextMonthDate,
    nextMonthDate,
    'Monthly utility bill reminder'
  );
}

function initSqliteDb(customPath = DEFAULT_DB_PATH) {
  if (sqliteInstance && currentDbPath === customPath) {
    return sqliteInstance;
  }
  if (sqliteInstance) {
    try {
      sqliteInstance.close();
    } catch (_err) {
      // ignore close errors during re-init
    }
    sqliteInstance = null;
  }

  if (customPath !== ':memory:') {
    fs.mkdirSync(path.dirname(customPath), { recursive: true });
  }

  const db = new DatabaseSync(customPath);
  db.exec(SQLITE_SCHEMA_SQL);
  seedDefaultCategories(db);
  seedDemoAccountIfEmpty(db);

  sqliteInstance = db;
  currentDbPath = customPath;
  return sqliteInstance;
}

function getSqliteDb() {
  if (!sqliteInstance) {
    return initSqliteDb(DEFAULT_DB_PATH);
  }
  return sqliteInstance;
}

function closeSqliteDb() {
  if (sqliteInstance) {
    try {
      sqliteInstance.close();
    } catch (_err) {
      // ignore
    }
    sqliteInstance = null;
    currentDbPath = null;
  }
}

/**
 * Translate Oracle SQL syntax/idioms used by backend models into equivalent SQLite SQL.
 */
function translateSql(rawSql) {
  let outBindName = null;
  let outColName = null;
  let sql = rawSql.trim();

  // Extract RETURNING <col> INTO :<bind>
  const retMatch = sql.match(/\bRETURNING\s+([a-zA-Z0-9_]+)\s+INTO\s+:([a-zA-Z0-9_]+)\s*;?$/i);
  if (retMatch) {
    outColName = retMatch[1];
    outBindName = retMatch[2];
    sql = sql.slice(0, retMatch.index) + `RETURNING ${outColName}`;
  }

  // Handle TO_CHAR formats explicitly before literal protection
  sql = sql.replace(/TO_CHAR\s*\(\s*([^,()]+(?:\([^)]*\))?)\s*,\s*'YYYY-MM-DD'\s*\)/gi, "strftime('%Y-%m-%d', $1)");
  sql = sql.replace(/TO_CHAR\s*\(\s*([^,()]+(?:\([^)]*\))?)\s*,\s*'YYYY-MM'\s*\)/gi, "strftime('%Y-%m', $1)");

  // Protect single-quoted SQL string literals while transforming remaining identifiers/functions
  const segments = sql.split(/('(?:''|[^'])*')/g);
  for (let i = 0; i < segments.length; i += 2) {
    let part = segments[i];
    part = part.replace(/\bFROM\s+DUAL\b/gi, '');
    part = part.replace(/\bNVL\s*\(/gi, 'COALESCE(');
    part = part.replace(/\bSYSTIMESTAMP\b/gi, "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
    part = part.replace(/\bSYSDATE\b/gi, "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
    part = part.replace(/TO_CHAR\s*\(\s*([^,()]+(?:\([^)]*\))?)\s*\)/gi, 'CAST($1 AS TEXT)');
    part = part.replace(/EXTRACT\s*\(\s*MONTH\s+FROM\s+([^)]+?)\s*\)/gi, "CAST(strftime('%m', $1) AS INTEGER)");
    part = part.replace(/EXTRACT\s*\(\s*YEAR\s+FROM\s+([^)]+?)\s*\)/gi, "CAST(strftime('%Y', $1) AS INTEGER)");
    part = part.replace(/EXTRACT\s*\(\s*DAY\s+FROM\s+([^)]+?)\s*\)/gi, "CAST(strftime('%d', $1) AS INTEGER)");
    part = part.replace(
      /\bOFFSET\s+(:[a-zA-Z0-9_]+|\d+)\s+ROWS\s+FETCH\s+(?:NEXT|FIRST)\s+(:[a-zA-Z0-9_]+|\d+)\s+ROWS?\s+ONLY\b/gi,
      'LIMIT $2 OFFSET $1'
    );
    part = part.replace(
      /\bFETCH\s+(?:FIRST|NEXT)\s+(:[a-zA-Z0-9_]+|\d+)\s+ROWS?\s+ONLY\b/gi,
      'LIMIT $1'
    );
    segments[i] = part;
  }

  const finalSql = segments.join('');

  // Collect all :named parameters outside string literals so we pass exact binds SQLite expects
  const usedParams = new Set();
  for (let i = 0; i < segments.length; i += 2) {
    const matches = segments[i].match(/:([a-zA-Z_][a-zA-Z0-9_]*)/g);
    if (matches) {
      for (const m of matches) {
        usedParams.add(m.slice(1));
      }
    }
  }

  return {
    sql: finalSql,
    usedParams,
    outBindName,
    outColName,
  };
}

function normalizeBindValue(val) {
  if (val === undefined || val === null) return null;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'boolean') return val ? 1 : 0;
  return val;
}

function toUpperKeys(row) {
  if (!row || typeof row !== 'object') return row;
  const mapped = {};
  for (const [k, v] of Object.entries(row)) {
    mapped[k.toUpperCase()] = v;
  }
  return mapped;
}

function wrapSqliteError(err, sql) {
  const msg = String(err.message || '');
  if (
    err.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    err.code === 'SQLITE_CONSTRAINT_PRIMARYKEY' ||
    msg.includes('UNIQUE constraint failed')
  ) {
    err.errorNum = 1;
    err.message = `ORA-00001: unique constraint violated (${msg})`;
  } else if (msg.includes('FOREIGN KEY constraint failed')) {
    const isDelete = /^\s*DELETE\b/i.test(sql);
    err.errorNum = isDelete ? 2292 : 2291;
    err.message = isDelete
      ? `ORA-02292: child record found (${msg})`
      : `ORA-02291: parent key not found (${msg})`;
  } else if (msg.includes('CHECK constraint failed')) {
    err.errorNum = 2290;
    err.message = `ORA-02290: check constraint violated (${msg})`;
  }
  return err;
}

function runStatementOnDb(db, rawSql, binds = {}) {
  const { sql, usedParams, outBindName, outColName } = translateSql(rawSql);
  const filteredBinds = {};
  for (const name of usedParams) {
    filteredBinds[name] = normalizeBindValue(binds[name]);
  }

  try {
    const stmt = db.prepare(sql);
    const trimmedUpper = sql.trimStart().toUpperCase();

    if (outBindName && outColName) {
      const row = usedParams.size > 0 ? stmt.get(filteredBinds) : stmt.get();
      const val = row ? row[outColName] ?? row[outColName.toLowerCase()] ?? row[outColName.toUpperCase()] : null;
      return {
        rows: [],
        rowsAffected: row ? 1 : 0,
        outBinds: { [outBindName]: [val] },
      };
    }

    if (trimmedUpper.startsWith('SELECT') || trimmedUpper.startsWith('WITH') || trimmedUpper.startsWith('PRAGMA')) {
      const rawRows = usedParams.size > 0 ? stmt.all(filteredBinds) : stmt.all();
      return {
        rows: rawRows.map(toUpperKeys),
        rowsAffected: 0,
      };
    }

    const info = usedParams.size > 0 ? stmt.run(filteredBinds) : stmt.run();
    return {
      rows: [],
      rowsAffected: Number(info.changes || 0),
    };
  } catch (err) {
    throw wrapSqliteError(err, sql);
  }
}

async function executeSqlite(sql, binds = {}) {
  const db = getSqliteDb();
  return runStatementOnDb(db, sql, binds);
}

async function withSqliteTransaction(callback) {
  const db = getSqliteDb();
  db.exec('BEGIN IMMEDIATE');
  const connAdapter = {
    execute: async (sql, binds = {}) => runStatementOnDb(db, sql, binds),
    commit: async () => {},
    rollback: async () => {},
    close: async () => {},
  };
  try {
    const result = await callback(connAdapter);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch (_rollbackErr) {
      // ignore if already rolled back
    }
    throw err;
  }
}

module.exports = {
  DEFAULT_DB_PATH,
  initSqliteDb,
  getSqliteDb,
  closeSqliteDb,
  executeSqlite,
  withSqliteTransaction,
  translateSql,
};
