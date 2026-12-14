const express = require('express');
const transactionController = require('../controllers/transactionController');
const summaryController = require('../controllers/summaryController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/summary', summaryController.getIncomeSummary);
router.get('/', transactionController.listIncome);
router.post('/', transactionController.createIncome);

module.exports = router;
