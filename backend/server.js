const app = require('./app');
const { config } = require('./config/env');
const { initPool, closePool, pingDatabase } = require('./config/db');
const { startRecurringScheduler, stopRecurringScheduler } = require('./services/recurringScheduler');

let server;

async function startServer() {
  const dbHealth = await pingDatabase();
  if (dbHealth.connected) {
    await initPool();
    if (dbHealth.mode === 'sqlite') {
      console.log('[DB] Local SQLite (Oracle-compatible mode) initialized with 11 tables & cleaned Kaggle dataset.');
      console.log('[DB] Demo login ready: demo@expensetracker.local / DemoUser@2026 (set ORACLE_* in .env for Oracle SQL).');
    } else {
      console.log('[DB] Oracle SQL connection pool initialized.');
    }
    startRecurringScheduler();
    console.log('[Scheduler] Recurring transaction scheduler started (hourly check).');
  } else {
    console.warn(`[DB] Database not connected (${dbHealth.message}). API server will start, and DB endpoints will return 503 until configured.`);
  }

  server = app.listen(config.port, () => {
    console.log(`[Server] Personal Expense Tracker API listening on http://localhost:${config.port}`);
  });
}

async function shutdown(signal) {
  console.log(`\n[Server] Received ${signal}. Closing server and Oracle pool...`);
  stopRecurringScheduler();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closePool();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
