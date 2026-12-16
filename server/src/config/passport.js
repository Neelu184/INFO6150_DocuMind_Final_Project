const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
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

// ---------------------------------------------------------------- Google OAuth 2.0

// Google sign-in is optional: without credentials the button is hidden and the routes redirect back.
const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/**
 * Called after Google confirms who the person is. Finds or creates the DocuMind user:
 *  1. a user already linked to this Google account,
 *  2. otherwise an existing account with the same email, which gets linked (only when Google
 *     has verified that the person owns that email, so nobody can take over an account),
 *  3. otherwise a new employee account.
 * Failures are reported through `info.code`, which the callback route turns into a message.
 */
async function googleVerify(_accessToken, _refreshToken, profile, done) {
  try {
    const email = profile.emails?.[0]?.value?.toLowerCase();
    const verified = profile._json?.email_verified === true || profile.emails?.[0]?.verified === true || profile.emails?.[0]?.verified === 'true';
    if (!email || !verified) return done(null, false, { code: 'google_email_unverified' });

    let user = await User.findOne({ googleId: profile.id });
    if (!user) {
      user = await User.findOne({ email });
      if (user) {
        user.googleId = profile.id; // link Google to the existing email/password account
      } else {
        user = new User({
          name: (profile.displayName || email.split('@')[0]).slice(0, 80),
          email,
          googleId: profile.id,
        }); // public sign-up: always an employee, no password
      }
    }
    if (!user.isActive) return done(null, false, { code: 'account_deactivated' });

    if (!user.avatar && profile.photos?.[0]?.value) user.avatar = profile.photos[0].value;
    user.lastLoginAt = new Date();
    await user.save();
    return done(null, user);
  } catch (err) {
    return done(err);
  }
}

if (googleEnabled) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback',
    state: true, // random value checked on return, protects the callback against CSRF
  }, googleVerify));
}

module.exports = { passport, googleEnabled, googleVerify };
