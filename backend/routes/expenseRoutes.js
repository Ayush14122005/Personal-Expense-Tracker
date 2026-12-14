const express = require('express');
const transactionController = require('../controllers/transactionController');
const summaryController = require('../controllers/summaryController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/summary', summaryController.getExpenseSummary);
router.get('/', transactionController.listExpenses);
router.post('/', transactionController.createExpense);

module.exports = router;
