const router = require('express').Router();
const ctrl = require('../controllers/admin.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth, requireRole('admin'));
router.get('/stats', ctrl.stats);
router.get('/activity', ctrl.activity);

module.exports = router;
