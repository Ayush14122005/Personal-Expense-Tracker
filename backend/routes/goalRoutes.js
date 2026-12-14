const express = require('express');
const goalController = require('../controllers/goalController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/', goalController.listGoals);
router.post('/', goalController.createGoal);
router.get('/:id', goalController.getGoal);
router.put('/:id', goalController.updateGoal);
router.delete('/:id', goalController.deleteGoal);
router.get('/:id/contributions', goalController.listContributions);
router.post('/:id/contributions', goalController.addContribution);
router.put('/:id/contributions/:contributionId', goalController.updateContribution);

module.exports = router;
