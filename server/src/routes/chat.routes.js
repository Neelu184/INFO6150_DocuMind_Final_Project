const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { body, query } = require('express-validator');
const ctrl = require('../controllers/chat.controller');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');

const limiter = rateLimit({ windowMs: 60 * 1000, limit: 15, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'You are asking too fast. Wait a moment and try again.' } });

router.use(requireAuth);
router.post('/', limiter, body('message').trim().isLength({ min: 2, max: 1500 }).withMessage('Question must be 2-1500 characters'), body('documentId').optional({ values: 'falsy' }).isMongoId(), validate, ctrl.ask);
router.get('/history', query('documentId').optional({ values: 'falsy' }).isMongoId(), validate, ctrl.history);
router.delete('/history', query('documentId').optional({ values: 'falsy' }).isMongoId(), validate, ctrl.clear);

module.exports = router;
