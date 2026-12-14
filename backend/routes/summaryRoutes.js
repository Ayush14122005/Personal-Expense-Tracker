const express = require('express');
const summaryController = require('../controllers/summaryController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/', summaryController.getOverallSummary);
router.get('/monthly', summaryController.getMonthlySummary);
router.get('/category', summaryController.getCategorySummary);
router.get('/account', summaryController.getAccountSummary);
router.get('/daily', summaryController.getDailySummary);

module.exports = router;
