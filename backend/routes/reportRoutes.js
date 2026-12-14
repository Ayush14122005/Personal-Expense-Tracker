const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/preview', reportController.getReportPreview);
router.get('/export', reportController.downloadReport);

module.exports = router;
