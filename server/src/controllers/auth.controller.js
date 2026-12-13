const bcrypt = require('bcrypt');
const { matchedData } = require('express-validator');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');

// One message for unknown email, wrong password and Google-only accounts,
// so the login form cannot be used to find out which emails are registered.
const INVALID_LOGIN = 'Invalid email or password';

// Hash compared against when the email is unknown, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync('documind-timing-guard', 12);

// Starts a session for the user. Passport regenerates the session id (prevents session fixation).
const startSession = (req, user) => new Promise((resolve, reject) => {
  req.login(user, (err) => (err ? reject(err) : resolve()));
});

/** POST /api/auth/register – public sign-up, always as an employee. */
exports.register = asyncHandler(async (req, res) => {
  // matchedData keeps only validated fields, so a client cannot send { role: 'admin' }.
  const { name, email, password } = matchedData(req, { locations: ['body'] });

  if (await User.exists({ email })) throw new AppError('An account with this email already exists', 409);

  const user = await User.create({ name, email, password, lastLoginAt: new Date() });
  await startSession(req, user);
  await audit.log(req, 'auth.register', { targetType: 'User', _id: user._id, email: user.email });

  res.status(201).json({ success: true, user });
});

/** POST /api/auth/login – email and password sign-in. */
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = matchedData(req, { locations: ['body'] });

  const user = await User.findOne({ email }).select('+password');
  const valid = user ? await user.comparePassword(password) : await bcrypt.compare(password, DUMMY_HASH) && false;

  if (!valid) {
    await audit.log(req, 'auth.login_failed', { targetType: 'User', targetLabel: email });
    throw new AppError(INVALID_LOGIN, 401);
  }
  // Only reveal that an account is deactivated after the correct password was given.
  if (!user.isActive) throw new AppError('This account has been deactivated. Contact an administrator.', 403);

  user.lastLoginAt = new Date();
  await user.save();
  await startSession(req, user);
  await audit.log(req, 'auth.login', { targetType: 'User', _id: user._id, email: user.email });

  res.json({ success: true, user });
});
