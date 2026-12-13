const router = require('express').Router();
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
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

// isString() first rejects objects such as { "$gt": "" } (NoSQL injection).
const email = body('email')
  .isString().withMessage('Email is required').bail()
  .trim().toLowerCase()
  .isEmail().withMessage('Enter a valid email address')
  .isLength({ max: 254 }).withMessage('Email is too long');

const registerRules = [
  body('name')
    .isString().withMessage('Name is required').bail()
    .trim()
    .isLength({ min: 2, max: 80 }).withMessage('Name must be 2 to 80 characters'),
  email,
  body('password')
    .isString().withMessage('Password is required').bail()
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    // bcrypt only uses the first 72 bytes, so longer passwords are rejected rather than silently cut.
    .isByteLength({ max: 72 }).withMessage('Password must be at most 72 characters')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
    .matches(/\d/).withMessage('Password must contain a number'),
];

const loginRules = [
  email,
  body('password')
    .isString().withMessage('Password is required').bail()
    .notEmpty().withMessage('Password is required')
    .isLength({ max: 200 }).withMessage('Password is too long'),
];

router.post('/register', registerLimiter, registerRules, validate, auth.register);
router.post('/login', loginLimiter, loginRules, validate, auth.login);
router.get('/me', requireAuth, auth.me);
router.post('/logout', requireAuth, auth.logout);

module.exports = router;
