const express = require('express');
const intelligenceController = require('../controllers/intelligenceController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/analysis', intelligenceController.getAnalysis);
router.get('/recommendations', intelligenceController.getRecommendations);

module.exports = router;
