const AppError = require('../utils/AppError');
const User = require('../models/User');

const ROLES = User.schema.path('role').enumValues; // ['admin', 'manager', 'employee']

// Rejects requests without a valid session. Passport sets req.user from the session cookie
// (see config/passport.js); deactivated or deleted users have no req.user.
const requireAuth = (req, _res, next) => {
  if (req.isAuthenticated && req.isAuthenticated()) return next();
  next(new AppError('Please sign in to continue', 401));
};

/**
 * Allows only the given roles, e.g. router.get('/stats', requireRole('admin'), ...).
 * Also checks sign-in, so it can be used on its own. The role is read from the database on every
 * request, so a role change by an admin takes effect immediately, without signing in again.
 */
const requireRole = (...roles) => {
  // Catch typos such as requireRole('admn') when the server starts, not when a user is wrongly blocked.
  const unknown = roles.filter((r) => !ROLES.includes(r));
  if (!roles.length || unknown.length) throw new Error(`requireRole: unknown role(s) ${unknown.join(', ') || '(none given)'}; use ${ROLES.join(', ')}`);

  return (req, res, next) => requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (roles.includes(req.user.role)) return next();
    next(new AppError('You do not have permission to do this', 403));
  });
};

module.exports = { requireAuth, requireRole, ROLES };
