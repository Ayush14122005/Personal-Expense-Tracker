const express = require('express');
const alertController = require('../controllers/alertController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/', alertController.getAlerts);
router.get('/history', alertController.getAlertHistory);
router.put('/read-all', alertController.markAllRead);
router.put('/:id/read', alertController.markAlertRead);

module.exports = router;
