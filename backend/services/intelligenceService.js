const { execute } = require('../config/db');
const summaryModel = require('../models/summaryModel');
const budgetModel = require('../models/budgetModel');
const { parseCurrency } = require('../utils/validators');

function computeMeanAndStdDev(values = []) {
  if (!values || values.length === 0) return { mean: 0, stdDev: 0 };
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const variance =
    values.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / values.length;
  return {
    mean: Number(mean.toFixed(2)),
    stdDev: Number(Math.sqrt(variance).toFixed(2)),
  };
}

function analyzeSpendingBehavior({
  monthlyRows = [],
  categoryRows = [],
  accountRows = [],
  categoryMonthlyRows = [],
  expenseTransactions = [],
  currency = 'INR',
}) {
  const expensesByCat = categoryRows
    .filter((c) => c.transactionType === 'EXPENSE')
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const highestExpenseCategory = expensesByCat[0] || null;
  const mostFrequentExpenseCategory =
    [...expensesByCat].sort((a, b) => b.transactionCount - a.transactionCount)[0] || null;

  const sortedMonths = [...monthlyRows]
    .filter((m) => m.totalExpenses > 0 || m.totalIncome > 0)
    .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));

  const expenseMonths = sortedMonths.filter((m) => m.totalExpenses > 0);
  const averageMonthlyExpenses =
    expenseMonths.length > 0
      ? Number(
          (
            expenseMonths.reduce((sum, m) => sum + m.totalExpenses, 0) /
            expenseMonths.length
          ).toFixed(2)
        )
      : 0;

  const mostExpensiveMonth =
    [...expenseMonths].sort((a, b) => b.totalExpenses - a.totalExpenses)[0] || null;
  const mostEconomicalMonth =
    [...expenseMonths].sort((a, b) => a.totalExpenses - b.totalExpenses)[0] || null;

  // Compare latest month vs previous month per category
  const allMonthKeys = Array.from(
    new Set(categoryMonthlyRows.map((r) => r.yearMonth))
  ).sort();
  const latestMonth = allMonthKeys[allMonthKeys.length - 1] || null;
  const previousMonth = allMonthKeys.length >= 2 ? allMonthKeys[allMonthKeys.length - 2] : null;

  const byCatMonth = new Map();
  for (const row of categoryMonthlyRows) {
    if (!byCatMonth.has(row.categoryId)) {
      byCatMonth.set(row.categoryId, {
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        months: new Map(),
      });
    }
    byCatMonth.get(row.categoryId).months.set(row.yearMonth, row.totalExpenses);
  }

  const increasingCategories = [];
  const decreasingCategories = [];
  const unusualCategorySpending = [];

  for (const catInfo of byCatMonth.values()) {
    if (latestMonth && previousMonth) {
      const currSpend = catInfo.months.get(latestMonth) || 0;
      const prevSpend = catInfo.months.get(previousMonth) || 0;
      const diff = Number((currSpend - prevSpend).toFixed(2));
      const pctChange =
        prevSpend > 0 ? Number(((diff / prevSpend) * 100).toFixed(1)) : null;

      if (diff > 0 && currSpend > 0) {
        increasingCategories.push({
          categoryId: catInfo.categoryId,
          categoryName: catInfo.categoryName,
          latestMonth,
          previousMonth,
          currentSpend: currSpend,
          previousSpend: prevSpend,
          diffAmount: diff,
          pctChange,
        });
      } else if (diff < 0 && prevSpend > 0) {
        decreasingCategories.push({
          categoryId: catInfo.categoryId,
          categoryName: catInfo.categoryName,
          latestMonth,
          previousMonth,
          currentSpend: currSpend,
          previousSpend: prevSpend,
          diffAmount: diff,
          pctChange,
        });
      }
    }

    // Statistical Unusual Spending Detection: requires >= 3 historical months prior to latestMonth
    if (latestMonth) {
      const currSpend = catInfo.months.get(latestMonth) || 0;
      const priorValues = [];
      for (const [ym, amt] of catInfo.months.entries()) {
        if (ym < latestMonth && amt > 0) priorValues.push(amt);
      }

      if (priorValues.length >= 3 && currSpend > 0) {
        const { mean, stdDev } = computeMeanAndStdDev(priorValues);
        const threshold = Number((mean + 2 * stdDev).toFixed(2));
        if (stdDev > 0 && currSpend > threshold) {
          unusualCategorySpending.push({
            categoryId: catInfo.categoryId,
            categoryName: catInfo.categoryName,
            month: latestMonth,
            currentSpend: currSpend,
            historicalMean: mean,
            stdDev,
            threshold,
            monthsAnalyzed: priorValues.length,
            note: 'Higher than historical mean + 2 × standard deviation (statistical variance, not fraud).',
          });
        }
      }
    }
  }

  // Unusually large single transactions (mean + 2 * stdDev when >= 5 expense transactions exist)
  let unusuallyLargeTransactions = [];
  if (expenseTransactions.length >= 5) {
    const amounts = expenseTransactions.map((t) => t.amount);
    const { mean, stdDev } = computeMeanAndStdDev(amounts);
    const txThreshold = Number((mean + 2 * stdDev).toFixed(2));
    if (stdDev > 0) {
      unusuallyLargeTransactions = expenseTransactions
        .filter((t) => t.amount > txThreshold)
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 10)
        .map((t) => ({
          ...t,
          historicalMean: mean,
          threshold: txThreshold,
          note: 'Significantly above your typical transaction size (mean + 2σ).',
        }));
    }
  }

  increasingCategories.sort((a, b) => b.diffAmount - a.diffAmount);
  decreasingCategories.sort((a, b) => a.diffAmount - b.diffAmount);

  return {
    currency,
    latestMonth,
    previousMonth,
    highestExpenseCategory,
    mostFrequentExpenseCategory,
    averageMonthlyExpenses,
    mostExpensiveMonth,
    mostEconomicalMonth,
    increasingCategories,
    decreasingCategories,
    accountPatterns: accountRows,
    unusualCategorySpending,
    unusuallyLargeTransactions,
    methodology: {
      unusualCategoryRule:
        'Flagged only when >= 3 prior active months exist and Latest Month > Historical Mean + (2 × StdDev).',
      unusualTransactionRule:
        'Flagged only when >= 5 expense transactions exist and Amount > Mean + (2 × StdDev).',
    },
  };
}

function buildRecommendations({ analysis, budgets = [], monthlyRows = [], currency = 'INR' }) {
  const recommendations = [];
  const generatedAt = new Date().toISOString();

  // 1. Exceeded budgets
  for (const b of budgets) {
    if (b.status === 'EXCEEDED') {
      recommendations.push({
        id: `REC_EXCEEDED_${b.budgetId}`,
        title: `${b.categoryName} exceeded its monthly budget`,
        explanation: `Your ${b.categoryName} spending reached ${b.actualExpenses} ${currency}, exceeding the planned ${b.budgetAmount} ${currency} limit by ${b.exceededAmount} ${currency}.`,
        categoryName: b.categoryName,
        supportingValue: `${b.utilisationPct}% utilised`,
        suggestedAction:
          'Review recent expenses in this category or consider adjusting next month’s budget if costs are structural.',
        severity: 'EXCEEDED',
        generatedAt,
        isRecommendation: true,
      });
    } else if (b.status === 'CRITICAL' || b.status === 'WARNING') {
      recommendations.push({
        id: `REC_WARN_${b.budgetId}`,
        title: `${b.categoryName} is approaching its budget cap`,
        explanation: `You have used ${b.utilisationPct}% (${b.actualExpenses} ${currency}) of your ${b.budgetAmount} ${currency} budget for ${b.categoryName}.`,
        categoryName: b.categoryName,
        supportingValue: `${b.remainingBudget} ${currency} remaining`,
        suggestedAction: 'Pace discretionary spending in this category for the remainder of the month.',
        severity: b.status,
        generatedAt,
        isRecommendation: true,
      });
    }
  }

  // 2. Increasing spending categories
  for (const inc of analysis.increasingCategories.slice(0, 3)) {
    recommendations.push({
      id: `REC_INC_${inc.categoryId}`,
      title: `${inc.categoryName} spending increased vs ${inc.previousMonth}`,
      explanation: `Spending in ${inc.categoryName} rose from ${inc.previousSpend} ${currency} in ${inc.previousMonth} to ${inc.currentSpend} ${currency} in ${inc.latestMonth}.`,
      categoryName: inc.categoryName,
      supportingValue:
        inc.pctChange !== null
          ? `+${inc.diffAmount} ${currency} (+${inc.pctChange}%)`
          : `+${inc.diffAmount} ${currency}`,
      suggestedAction: `Check recurring or non-essential purchases in ${inc.categoryName}.`,
      severity: 'INFO',
      generatedAt,
      isRecommendation: true,
    });
  }

  // 3. Positive reinforcement for decreasing categories
  for (const dec of analysis.decreasingCategories.slice(0, 2)) {
    recommendations.push({
      id: `REC_DEC_${dec.categoryId}`,
      title: `Spending improved in ${dec.categoryName}`,
      explanation: `Your ${dec.categoryName} spending decreased by ${Math.abs(
        dec.diffAmount
      )} ${currency} compared with ${dec.previousMonth}.`,
      categoryName: dec.categoryName,
      supportingValue: `${dec.diffAmount} ${currency} (${dec.pctChange}%)`,
      suggestedAction: 'Consider allocating part of these savings toward an emergency fund or goal.',
      severity: 'POSITIVE',
      generatedAt,
      isRecommendation: true,
    });
  }

  // 4. Savings rate comparison across latest 2 months
  const sortedMonths = [...monthlyRows].sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));
  if (sortedMonths.length >= 2) {
    const latest = sortedMonths[sortedMonths.length - 1];
    const prev = sortedMonths[sortedMonths.length - 2];
    if (latest.totalIncome > 0 && prev.totalIncome > 0) {
      const latestRate = Number(((latest.netSavings / latest.totalIncome) * 100).toFixed(1));
      const prevRate = Number(((prev.netSavings / prev.totalIncome) * 100).toFixed(1));
      if (latestRate < prevRate) {
        recommendations.push({
          id: 'REC_SAVINGS_RATE_DROP',
          title: 'Monthly savings rate decreased compared with prior month',
          explanation: `Your savings rate moved from ${prevRate}% in ${prev.yearMonth} to ${latestRate}% in ${latest.yearMonth}.`,
          categoryName: 'Overall Savings',
          supportingValue: `${latestRate}% vs ${prevRate}%`,
          suggestedAction: 'Compare discretionary categories to restore your previous savings pace.',
          severity: 'WARNING',
          generatedAt,
          isRecommendation: true,
        });
      }
    }
  }

  // 5. Unusual spending statistical notices
  for (const u of analysis.unusualCategorySpending) {
    recommendations.push({
      id: `REC_UNUSUAL_${u.categoryId}`,
      title: `Unusual spending variance in ${u.categoryName}`,
      explanation: `${u.month} spending (${u.currentSpend} ${currency}) exceeded the statistical threshold (${u.threshold} ${currency}) calculated from ${u.monthsAnalyzed} prior months.`,
      categoryName: u.categoryName,
      supportingValue: `Mean ${u.historicalMean} + 2σ`,
      suggestedAction: 'Verify whether this was a one-time expense or requires updating your category budget.',
      severity: 'WARNING',
      generatedAt,
      isRecommendation: true,
    });
  }

  return recommendations;
}

async function getSpendingAnalysis(userId, query = {}) {
  const currency = parseCurrency(query.currency, 'INR');
  const [monthlyRows, categoryRows, accountRows, catMonthlyRes, expenseTxRes] = await Promise.all([
    summaryModel.getMonthlySummary(userId, { currency }),
    summaryModel.getCategorySummary(userId, { currency }),
    summaryModel.getAccountSummary(userId, { currency }),
    execute(
      `SELECT
          c.category_id,
          c.category_name,
          TO_CHAR(t.transaction_date, 'YYYY-MM') AS year_month,
          NVL(SUM(t.amount), 0) AS total_expenses
        FROM TRANSACTIONS t
        JOIN CATEGORIES c ON t.category_id = c.category_id
       WHERE t.user_id = :userId
         AND t.transaction_type = 'EXPENSE'
         AND UPPER(t.currency) = UPPER(:currency)
       GROUP BY c.category_id, c.category_name, TO_CHAR(t.transaction_date, 'YYYY-MM')
       ORDER BY year_month ASC`,
      { userId, currency }
    ),
    execute(
      `SELECT
          t.transaction_id,
          t.transaction_date,
          t.description,
          t.amount,
          t.currency,
          c.category_name,
          a.account_name
        FROM TRANSACTIONS t
        JOIN CATEGORIES c ON t.category_id = c.category_id
        JOIN ACCOUNTS a   ON t.account_id = a.account_id
       WHERE t.user_id = :userId
         AND t.transaction_type = 'EXPENSE'
         AND UPPER(t.currency) = UPPER(:currency)
       ORDER BY t.transaction_date DESC
       FETCH NEXT 500 ROWS ONLY`,
      { userId, currency }
    ),
  ]);

  const categoryMonthlyRows = catMonthlyRes.rows.map((r) => ({
    categoryId: r.CATEGORY_ID,
    categoryName: r.CATEGORY_NAME,
    yearMonth: r.YEAR_MONTH,
    totalExpenses: Number(r.TOTAL_EXPENSES || 0),
  }));

  const expenseTransactions = expenseTxRes.rows.map((r) => ({
    transactionId: r.TRANSACTION_ID,
    transactionDate: r.TRANSACTION_DATE,
    description: r.DESCRIPTION,
    amount: Number(r.AMOUNT || 0),
    currency: r.CURRENCY,
    categoryName: r.CATEGORY_NAME,
    accountName: r.ACCOUNT_NAME,
  }));

  return analyzeSpendingBehavior({
    monthlyRows,
    categoryRows,
    accountRows,
    categoryMonthlyRows,
    expenseTransactions,
    currency,
  });
}

async function getSmartRecommendations(userId, query = {}) {
  const currency = parseCurrency(query.currency, 'INR');
  const now = new Date();
  const month = query.month ? Number(query.month) : now.getMonth() + 1;
  const year = query.year ? Number(query.year) : now.getFullYear();

  const [analysis, budgets, monthlyRows] = await Promise.all([
    getSpendingAnalysis(userId, { currency }),
    budgetModel.findAllByUser(userId, { month, year, currency }),
    summaryModel.getMonthlySummary(userId, { currency }),
  ]);

  return buildRecommendations({ analysis, budgets, monthlyRows, currency });
}

module.exports = {
  computeMeanAndStdDev,
  analyzeSpendingBehavior,
  buildRecommendations,
  getSpendingAnalysis,
  getSmartRecommendations,
};
