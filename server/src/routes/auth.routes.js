const router = require('express').Router();
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { emailRule, nameRule, passwordRule } = require('../validators/user.rules');
const auth = require('../controllers/auth.controller');

const tooMany = (message) => ({ success: false, message });

// 5 failed sign-ins per IP in 15 minutes; successful sign-ins do not count.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany('Too many failed sign-in attempts. Try again in 15 minutes.'),
});

// 10 new accounts per IP per hour.
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany('Too many accounts created from this network. Try again later.'),
});

const registerRules = [nameRule(), emailRule(), passwordRule()];

const loginRules = [
  emailRule(),
  body('password')
    .isString().withMessage('Password is required').bail()
    .notEmpty().withMessage('Password is required')
    .isLength({ max: 200 }).withMessage('Password is too long'),
];

router.post('/register', registerLimiter, registerRules, validate, auth.register);
router.post('/login', loginLimiter, loginRules, validate, auth.login);
router.get('/google/status', auth.googleStatus);
router.get('/google', auth.googleStart);
router.get('/google/callback', auth.googleCallback);
router.get('/me', requireAuth, auth.me);
router.post('/logout', requireAuth, auth.logout);

module.exports = router;
