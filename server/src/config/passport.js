const passport = require('passport');
const User = require('../models/User');

// The session stores only the user id; the full user is reloaded on every request.
passport.serializeUser((user, done) => done(null, user.id));

// Returning false for a missing or deactivated user ends that session immediately.
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user && user.isActive ? user : false);
  } catch (err) {
    done(err);
  }
});

module.exports = { passport };
