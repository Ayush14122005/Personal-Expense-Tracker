/**
 * Optional CLI utility to import data/processed/cleaned_transactions.csv
 * into Oracle SQL for a target user account.
 *
 * Usage:
 *   node scripts/importCsvToOracle.js <email> [password] [fullName]
 */

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { withTransaction, closePool, initPool, oracledb } = require('../config/db');

const CSV_PATH = path.resolve(__dirname, '../../data/processed/cleaned_transactions.csv');

function parseCsvLine(line) {
  const values = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  const password = process.argv[3] || '';
  const fullName = process.argv[4] || 'Expense Tracker User';

  if (!email || !password || password.length < 8) {
    console.error(
      'Usage: node scripts/importCsvToOracle.js <email> <password(min 8 chars)> [fullName]'
    );
    process.exit(1);
  }

  if (!fs.existsSync(CSV_PATH)) {
    console.error(`Cleaned CSV not found at ${CSV_PATH}. Run python/data_cleaning.py first.`);
    process.exit(1);
  }

  const lines = fs
    .readFileSync(CSV_PATH, 'utf-8')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] !== undefined ? cols[idx] : '';
    });
    return obj;
  });

  await initPool();

  const summary = await withTransaction(async (conn) => {
    // 1. Ensure user exists
    let userRes = await conn.execute(
      `SELECT user_id FROM USERS WHERE LOWER(email) = LOWER(:email)`,
      { email }
    );
    let userId = userRes.rows[0]?.USER_ID;

    if (!userId) {
      const passwordHash = await bcrypt.hash(password, 10);
      const insertUser = await conn.execute(
        `INSERT INTO USERS (full_name, email, password_hash)
         VALUES (:fullName, :email, :passwordHash)
         RETURNING user_id INTO :userId`,
        {
          fullName,
          email,
          passwordHash,
          userId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        }
      );
      userId = insertUser.outBinds.userId[0];
    }

    // 2. Map or create accounts
    const accountCache = new Map();
    const accRes = await conn.execute(
      `SELECT account_id, account_name FROM ACCOUNTS WHERE user_id = :userId`,
      { userId }
    );
    accRes.rows.forEach((r) => accountCache.set(r.ACCOUNT_NAME.toLowerCase(), r.ACCOUNT_ID));

    // 3. Map or create categories
    const categoryCache = new Map();
    const catRes = await conn.execute(
      `SELECT category_id, category_name, category_type
         FROM CATEGORIES
        WHERE user_id IS NULL OR user_id = :userId`,
      { userId }
    );
    catRes.rows.forEach((r) =>
      categoryCache.set(`${r.CATEGORY_NAME.toLowerCase()}::${r.CATEGORY_TYPE}`, r.CATEGORY_ID)
    );

    let inserted = 0;
    for (const row of rows) {
      const accountName = row.account || 'Cash';
      const currency = (row.currency || 'INR').toUpperCase();
      const txType = (row.transaction_type || 'EXPENSE').toUpperCase();
      const catName = row.category || 'Other';

      let accountId = accountCache.get(accountName.toLowerCase());
      if (!accountId) {
        const accInsert = await conn.execute(
          `INSERT INTO ACCOUNTS (user_id, account_name, account_type, currency, opening_balance)
           VALUES (:userId, :accountName, :accountType, :currency, 0)
           RETURNING account_id INTO :accountId`,
          {
            userId,
            accountName,
            accountType: accountName.toLowerCase().includes('cash') ? 'Cash' : 'Bank',
            currency,
            accountId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        accountId = accInsert.outBinds.accountId[0];
        accountCache.set(accountName.toLowerCase(), accountId);
      }

      const catKey = `${catName.toLowerCase()}::${txType}`;
      let categoryId = categoryCache.get(catKey);
      if (!categoryId) {
        const catInsert = await conn.execute(
          `INSERT INTO CATEGORIES (user_id, category_name, category_type, description)
           VALUES (:userId, :catName, :txType, 'Imported from Kaggle dataset')
           RETURNING category_id INTO :categoryId`,
          {
            userId,
            catName,
            txType,
            categoryId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        categoryId = catInsert.outBinds.categoryId[0];
        categoryCache.set(catKey, categoryId);
      }

      await conn.execute(
        `INSERT INTO TRANSACTIONS (
            user_id, account_id, category_id, transaction_date,
            description, subcategory, amount, currency, transaction_type, notes
         ) VALUES (
            :userId, :accountId, :categoryId, :txDate,
            :description, :subcategory, :amount, :currency, :txType, :notes
         )`,
        {
          userId,
          accountId,
          categoryId,
          txDate: new Date(row.transaction_date.replace(' ', 'T')),
          description: row.description || catName,
          subcategory: row.subcategory || null,
          amount: Number(row.amount),
          currency,
          txType,
          notes: row.notes || null,
        }
      );
      inserted += 1;
    }

    return { userId, inserted };
  });

  console.log(`Successfully imported ${summary.inserted} transactions for user_id=${summary.userId} (${email}).`);
  await closePool();
}

main().catch(async (err) => {
  console.error('Import failed:', err);
  await closePool();
  process.exit(1);
});
