const summaryModel = require('../models/summaryModel');
const transactionModel = require('../models/transactionModel');
const budgetModel = require('../models/budgetModel');
const ApiError = require('../utils/ApiError');
const {
  parseCurrency,
  parseDateValue,
  parsePositiveInt,
} = require('../utils/validators');
const {
  generateCsvBuffer,
  generateExcelBuffer,
  generatePdfBuffer,
} = require('../utils/exportFormatters');

const VALID_REPORT_TYPES = ['transactions', 'monthly', 'category', 'budget'];
const VALID_FORMATS = ['csv', 'excel', 'pdf'];

function parseReportQuery(query = {}) {
  const reportType = String(query.reportType || 'transactions').trim().toLowerCase();
  if (!VALID_REPORT_TYPES.includes(reportType)) {
    throw new ApiError(400, `reportType must be one of: ${VALID_REPORT_TYPES.join(', ')}.`);
  }

  const format = String(query.format || 'csv').trim().toLowerCase();
  if (!VALID_FORMATS.includes(format)) {
    throw new ApiError(400, `format must be one of: ${VALID_FORMATS.join(', ')}.`);
  }

  const filters = {};
  if (query.startDate) {
    const start = parseDateValue(query.startDate, 'startDate', false);
    start.setHours(0, 0, 0, 0);
    filters.startDate = start;
  }
  if (query.endDate) {
    const end = parseDateValue(query.endDate, 'endDate', false);
    end.setHours(23, 59, 59, 999);
    filters.endDate = end;
  }
  if (query.currency) {
    filters.currency = parseCurrency(query.currency);
  }
  if (query.type) {
    const t = String(query.type).trim().toUpperCase();
    if (t === 'INCOME' || t === 'EXPENSE') filters.type = t;
  }

  const now = new Date();
  const month = query.month ? parsePositiveInt(query.month, 'month') : now.getMonth() + 1;
  const year = query.year ? parsePositiveInt(query.year, 'year') : now.getFullYear();

  return { reportType, format, filters, month, year };
}

async function getReportDataset(userId, query = {}) {
  const { reportType, filters, month, year } = parseReportQuery({ ...query, format: 'csv' });

  const overallSummary = await summaryModel.getOverallSummaryByCurrency(userId, filters);

  if (reportType === 'monthly') {
    const monthly = await summaryModel.getMonthlySummary(userId, filters);
    return {
      reportType,
      title: 'Monthly Financial Summary Report',
      overallSummary,
      columns: [
        { header: 'Month', key: 'yearMonth', width: 14 },
        { header: 'Currency', key: 'currency', width: 10 },
        { header: 'Total Income', key: 'totalIncome', width: 16 },
        { header: 'Total Expenses', key: 'totalExpenses', width: 16 },
        { header: 'Net Savings', key: 'netSavings', width: 16 },
        { header: 'Transactions', key: 'transactionCount', width: 14 },
      ],
      rows: monthly,
    };
  }

  if (reportType === 'category') {
    const categories = await summaryModel.getCategorySummary(userId, filters);
    return {
      reportType,
      title: 'Category-Wise Financial Report',
      overallSummary,
      columns: [
        { header: 'Category', key: 'categoryName', width: 22 },
        { header: 'Type', key: 'transactionType', width: 12 },
        { header: 'Currency', key: 'currency', width: 10 },
        { header: 'Total Amount', key: 'totalAmount', width: 16 },
        { header: 'Average Amount', key: 'averageAmount', width: 16 },
        { header: 'Transactions', key: 'transactionCount', width: 14 },
      ],
      rows: categories,
    };
  }

  if (reportType === 'budget') {
    const budgets = await budgetModel.findAllByUser(userId, {
      month,
      year,
      currency: filters.currency || undefined,
    });
    return {
      reportType,
      title: `Budget Performance Report (${month}/${year})`,
      overallSummary,
      columns: [
        { header: 'Budget Name', key: 'budgetName', width: 24 },
        { header: 'Scope', key: 'budgetType', width: 12 },
        { header: 'Currency', key: 'currency', width: 10 },
        { header: 'Planned Budget', key: 'budgetAmount', width: 16 },
        { header: 'Actual Expenses', key: 'actualExpenses', width: 16 },
        { header: 'Remaining', key: 'remainingBudget', width: 16 },
        { header: 'Utilisation %', key: 'utilisationPct', width: 14 },
        { header: 'Status', key: 'status', width: 12 },
      ],
      rows: budgets,
    };
  }

  // Default: transactions report (up to 5000 rows per export)
  const txRes = await transactionModel.findAll(
    userId,
    filters,
    { page: 1, limit: 5000 },
    { sortBy: 'date', sortOrder: 'desc' }
  );

  const formattedRows = (txRes.items || []).map((t) => ({
    transactionId: t.transactionId,
    transactionDate: t.transactionDate ? new Date(t.transactionDate).toISOString().slice(0, 10) : '',
    description: t.description,
    categoryName: t.categoryName,
    accountName: t.accountName,
    transactionType: t.transactionType,
    amount: t.amount,
    currency: t.currency,
  }));

  return {
    reportType,
    title: 'Financial Transactions Report',
    overallSummary,
    columns: [
      { header: 'ID', key: 'transactionId', width: 10 },
      { header: 'Date', key: 'transactionDate', width: 14 },
      { header: 'Description', key: 'description', width: 28 },
      { header: 'Category', key: 'categoryName', width: 18 },
      { header: 'Account', key: 'accountName', width: 20 },
      { header: 'Type', key: 'transactionType', width: 12 },
      { header: 'Amount', key: 'amount', width: 14 },
      { header: 'Currency', key: 'currency', width: 10 },
    ],
    rows: formattedRows,
  };
}

async function exportReport(userId, query = {}) {
  const { reportType, format, filters } = parseReportQuery(query);
  const dataset = await getReportDataset(userId, query);

  const dateRangeText =
    filters.startDate || filters.endDate
      ? `Period: ${filters.startDate ? filters.startDate.toISOString().slice(0, 10) : 'Start'} to ${
          filters.endDate ? filters.endDate.toISOString().slice(0, 10) : 'Present'
        }`
      : 'Period: All Recorded Dates';
  const currencyText = filters.currency ? `Currency: ${filters.currency}` : 'Currencies: All';
  const subtitle = `${dateRangeText} | ${currencyText} | Generated: ${new Date().toISOString().slice(0, 10)}`;

  const summaryLines = (dataset.overallSummary || []).map(
    (s) =>
      `${s.currency}: Income ${s.totalIncome}, Expenses ${s.totalExpenses}, Net Savings ${s.netSavings}, Savings Rate ${s.savingsRate}%`
  );

  const stamp = new Date().toISOString().slice(0, 10);

  if (format === 'csv') {
    const buffer = generateCsvBuffer(dataset.columns, dataset.rows);
    return {
      buffer,
      contentType: 'text/csv; charset=utf-8',
      filename: `${reportType}_report_${stamp}.csv`,
    };
  }

  if (format === 'excel') {
    const buffer = await generateExcelBuffer({
      title: dataset.title,
      subtitle,
      columns: dataset.columns,
      rows: dataset.rows,
    });
    return {
      buffer,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `${reportType}_report_${stamp}.xlsx`,
    };
  }

  const buffer = await generatePdfBuffer({
    title: dataset.title,
    subtitle,
    summaryLines,
    columns: dataset.columns,
    rows: dataset.rows,
  });
  return {
    buffer,
    contentType: 'application/pdf',
    filename: `${reportType}_report_${stamp}.pdf`,
  };
}

module.exports = {
  parseReportQuery,
  getReportDataset,
  exportReport,
};
