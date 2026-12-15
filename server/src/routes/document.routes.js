const router = require('express').Router();
const { body, param } = require('express-validator');
const ctrl = require('../controllers/document.controller');
const validate = require('../middleware/validate');
const upload = require('../middleware/upload');
const Document = require('../models/Document');
const { requireAuth, requireRole } = require('../middleware/auth');

const id = param('id').isMongoId().withMessage('Invalid document id');

router.use(requireAuth);

// Dashboard numbers and due-date alerts (must come before '/:id')
router.get('/stats', ctrl.stats);

router.post('/', upload.single, ctrl.upload);
router.get('/', ctrl.list);
router.get('/:id', id, validate, ctrl.get);
router.put('/:id', id,
  body('title').optional().trim().isLength({ min: 1, max: 150 }).withMessage('Title must be 1-150 characters'),
  body('category').optional().isIn(Document.CATEGORIES),
  body('tags').optional().isArray({ max: 12 }),
  body('tags.*').optional().isString().trim().isLength({ max: 30 }),
  body('summary').optional().isString().isLength({ max: 2000 }),
  body('extractedFields').optional().isArray({ max: 40 }),
  body('extractedFields.*.key').optional().trim().notEmpty().withMessage('Field name is required').isLength({ max: 80 }),
  body('extractedFields.*.value').optional().trim().isLength({ max: 500 }),
  body('fieldsVerified').optional().isBoolean(),
  validate, ctrl.update);
router.delete('/:id', id, validate, ctrl.remove);
router.get('/:id/download', id, validate, ctrl.download);
router.get('/:id/export', id, validate, ctrl.exportData);
router.post('/:id/analyze', id, validate, ctrl.analyze);
router.post('/:id/share', id, body('userId').isMongoId().withMessage('Choose a user to share with'), body('permission').optional().isIn(['view', 'comment']), body('expiresAt').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid expiry date'), validate, ctrl.share);
router.delete('/:id/share/:userId', id, param('userId').isMongoId(), validate, ctrl.unshare);
router.post('/:id/submit', id, validate, ctrl.submit);
router.post('/:id/review', requireRole('admin', 'manager'), id, body('decision').isIn(['approved', 'rejected']).withMessage('Decision must be approved or rejected'), body('note').optional().isString().isLength({ max: 1000 }),
  body('note').if(body('decision').equals('rejected')).trim().notEmpty().withMessage('Add a note explaining the rejection'), validate, ctrl.review);

module.exports = router;