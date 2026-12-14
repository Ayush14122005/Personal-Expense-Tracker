const asyncHandler = require('../utils/asyncHandler');
const recurringService = require('../services/recurringService');

const listRules = asyncHandler(async (req, res) => {
  const data = await recurringService.listRules(req.user.userId, req.query);
  res.status(200).json({ success: true, data });
});

const listReminders = asyncHandler(async (req, res) => {
  const data = await recurringService.listRules(req.user.userId, { billReminderOnly: 'true' });
  res.status(200).json({ success: true, data: data.rules });
});

const createRule = asyncHandler(async (req, res) => {
  const data = await recurringService.createRule(req.user.userId, req.body);
  res.status(201).json({ success: true, message: 'Recurring rule created.', data });
});

const updateRule = asyncHandler(async (req, res) => {
  const data = await recurringService.updateRule(req.user.userId, req.params.id, req.body);
  res.status(200).json({ success: true, message: 'Recurring rule updated.', data });
});

const pauseRule = asyncHandler(async (req, res) => {
  const data = await recurringService.pauseRule(req.user.userId, req.params.id);
  res.status(200).json({ success: true, message: 'Recurring rule paused.', data });
});

const resumeRule = asyncHandler(async (req, res) => {
  const data = await recurringService.resumeRule(req.user.userId, req.params.id);
  res.status(200).json({ success: true, message: 'Recurring rule resumed.', data });
});

const executeRule = asyncHandler(async (req, res) => {
  const data = await recurringService.executeRuleManually(req.user.userId, req.params.id);
  res.status(201).json({ success: true, message: 'Recurring transaction generated.', data });
});

const updateReminderStatus = asyncHandler(async (req, res) => {
  const data = await recurringService.setReminderStatus(
    req.user.userId,
    req.params.id,
    req.body.reminderStatus
  );
  res.status(200).json({ success: true, message: 'Reminder status updated.', data });
});

const deleteRule = asyncHandler(async (req, res) => {
  const data = await recurringService.deleteRule(req.user.userId, req.params.id);
  res.status(200).json({ success: true, message: 'Recurring rule deleted.', data });
});

module.exports = {
  listRules,
  listReminders,
  createRule,
  updateRule,
  pauseRule,
  resumeRule,
  executeRule,
  updateReminderStatus,
  deleteRule,
};
