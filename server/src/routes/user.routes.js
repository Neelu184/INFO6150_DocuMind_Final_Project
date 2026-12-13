const router = require('express').Router();
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { requireAuth, requireRole, ROLES } = require('../middleware/auth');
const { emailRule, nameRule, passwordRule, departmentRule } = require('../validators/user.rules');
const users = require('../controllers/user.controller');

const search = query('q').optional().isString().bail().trim().isLength({ max: 100 }).withMessage('Search is too long');
const idParam = param('id').isMongoId().withMessage('Invalid user id');
const roleRule = (field, optional) => {
  const r = body(field);
  return (optional ? r.optional() : r).isIn(ROLES).withMessage(`Role must be one of: ${ROLES.join(', ')}`);
};

router.use(requireAuth);

// ---- Any signed-in user (defined before /:id so "me" and "directory" are not read as ids)
router.get('/directory', [search], validate, users.directory);
router.put('/me', [nameRule().optional(), departmentRule()], validate, users.updateMe);
router.put('/me/password', [
  body('currentPassword').optional().isString().withMessage('Current password must be text'),
  passwordRule('newPassword'),
], validate, users.changeMyPassword);

// ---- Admin only
const admin = requireRole('admin');
router.get('/', admin, [
  search,
  query('role').optional().isIn(ROLES).withMessage(`Role must be one of: ${ROLES.join(', ')}`),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be 1 or more').toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be 1 to 50').toInt(),
], validate, users.list);
router.post('/', admin, [nameRule(), emailRule(), passwordRule(), roleRule('role'), departmentRule()], validate, users.create);
router.get('/:id', admin, [idParam], validate, users.get);
router.put('/:id', admin, [
  idParam,
  nameRule().optional(),
  roleRule('role', true),
  body('isActive').optional().isBoolean({ strict: true }).withMessage('isActive must be true or false'),
  departmentRule(),
  passwordRule().optional(),
], validate, users.update);
router.delete('/:id', admin, [idParam], validate, users.remove);

module.exports = router;
