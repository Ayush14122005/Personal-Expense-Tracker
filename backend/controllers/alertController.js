const asyncHandler = require('../utils/asyncHandler');
const alertService = require('../services/alertService');

const getAlerts = asyncHandler(async (req, res) => {
  const data = await alertService.listAlerts(req.user.userId, req.query);
  res.status(200).json({ success: true, data });
});

const getAlertHistory = asyncHandler(async (req, res) => {
  const data = await alertService.getAlertHistory(req.user.userId, req.query);
  res.status(200).json({ success: true, data });
});

const markAlertRead = asyncHandler(async (req, res) => {
  const data = await alertService.markAlertRead(req.user.userId, req.params.id);
  res.status(200).json({ success: true, message: 'Alert marked as read.', data });
});

const markAllRead = asyncHandler(async (req, res) => {
  const data = await alertService.markAllAlertsRead(req.user.userId);
  res.status(200).json({ success: true, message: 'All alerts marked as read.', data });
});

module.exports = {
  getAlerts,
  getAlertHistory,
  markAlertRead,
  markAllRead,
};
