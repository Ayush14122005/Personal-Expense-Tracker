const recurringModel = require('../models/recurringModel');
const recurringService = require('./recurringService');
const { pingDatabase } = require('../config/db');

let timerHandle = null;
let isRunning = false;

async function runDueRecurringPass() {
  if (isRunning) return { skipped: true };
  isRunning = true;
  try {
    const db = await pingDatabase();
    if (!db.connected) {
      return { executedCount: 0, connected: false };
    }
    const dueRules = await recurringModel.findAllDueActiveRules(new Date());
    let executedCount = 0;
    for (const rule of dueRules) {
      const results = await recurringService.processSingleRuleOccurrences(rule, new Date());
      executedCount += results.length;
    }
    if (executedCount > 0) {
      console.log(`[Scheduler] Executed ${executedCount} due recurring transaction(s).`);
    }
    return { executedCount, connected: true };
  } catch (err) {
    console.error('[Scheduler] Recurring transaction pass failed:', err.message);
    return { executedCount: 0, error: err.message };
  } finally {
    isRunning = false;
  }
}

function startRecurringScheduler(intervalMs = 60 * 60 * 1000) {
  if (timerHandle) return;
  // Run once shortly after startup, then periodically
  setTimeout(() => {
    runDueRecurringPass();
  }, 5000);
  timerHandle = setInterval(() => {
    runDueRecurringPass();
  }, intervalMs);
}

function stopRecurringScheduler() {
  if (timerHandle) {
    clearInterval(timerHandle);
    timerHandle = null;
  }
}

module.exports = {
  runDueRecurringPass,
  startRecurringScheduler,
  stopRecurringScheduler,
};
