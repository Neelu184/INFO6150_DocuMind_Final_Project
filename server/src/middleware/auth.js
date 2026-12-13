const AppError = require('../utils/AppError');

// Rejects requests without a valid session. Passport sets req.user from the session cookie
// (see config/passport.js); deactivated or deleted users have no req.user.
exports.requireAuth = (req, _res, next) => {
  if (req.isAuthenticated && req.isAuthenticated()) return next();
  next(new AppError('Please sign in to continue', 401));
};
