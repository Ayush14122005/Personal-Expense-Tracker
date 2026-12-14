const express = require('express');
const savingsController = require('../controllers/savingsController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/summary', savingsController.getSummary);
router.get('/history', savingsController.getHistory);
router.put('/target', savingsController.upsertTarget);

module.exports = router;
