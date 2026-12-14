const express = require('express');
const recurringController = require('../controllers/recurringController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/reminders', recurringController.listReminders);
router.get('/', recurringController.listRules);
router.post('/', recurringController.createRule);
router.put('/:id', recurringController.updateRule);
router.delete('/:id', recurringController.deleteRule);
router.post('/:id/pause', recurringController.pauseRule);
router.post('/:id/resume', recurringController.resumeRule);
router.post('/:id/execute', recurringController.executeRule);
router.put('/:id/reminder-status', recurringController.updateReminderStatus);

module.exports = router;
