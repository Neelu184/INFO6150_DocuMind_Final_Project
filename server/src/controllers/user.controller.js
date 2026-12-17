const fsp = require('fs/promises');
const path = require('path');
const mongoose = require('mongoose');
const { matchedData } = require('express-validator');
const User = require('../models/User');
const Document = require('../models/Document');
const ChatMessage = require('../models/ChatMessage');
const { UPLOAD_DIR } = require('../middleware/upload');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');
const audit = require('../services/audit.service');

const LAST_ADMIN = 'DocuMind needs at least one active administrator. Make someone else an admin first.';

const activeAdmins = () => User.countDocuments({ role: 'admin', isActive: true });
const isActiveAdmin = (u) => u.role === 'admin' && u.isActive;

/**
 * Ends every session of a user (e.g. after a password reset or deletion), except `keepSessionId`.
 * connect-mongo stores each session as a JSON string containing {"passport":{"user":"<id>"}}.
 */
// Sessions are stored as serialized Passport data; remove every session containing this user id.
async function endSessions(userId, keepSessionId) {
  const filter = { session: { $regex: `"passport":\\{"user":"${String(userId)}"\\}` } };
  if (keepSessionId) filter._id = { $ne: keepSessionId };
  await mongoose.connection.collection('sessions').deleteMany(filter);
}

/**
 * Saves a change that might remove the last active admin. The count is checked again after
 * saving, so two admins demoting each other at the same moment cannot leave the system with none:
 * whoever finds zero admins afterwards undoes their own change and gets a 409.
 */
// Guard role/status changes that would remove an active administrator; preserve the previous values
// so a rejected last-admin change can be rolled back for this user.
async function saveKeepingAnAdmin(user, before) {
  const losingAdmin = isActiveAdmin(before) && !isActiveAdmin(user);
  if (losingAdmin && (await activeAdmins()) <= 1) throw new AppError(LAST_ADMIN, 409);
  await user.save();
  if (losingAdmin && (await activeAdmins()) === 0) {
    await User.updateOne({ _id: user._id }, { role: before.role, isActive: before.isActive });
    throw new AppError(LAST_ADMIN, 409);
  }
}

const findUser = async (id) => {
  const user = await User.findById(id);
  if (!user) throw new AppError('User not found', 404);
  return user;
};

// ---------------------------------------------------------------- any signed-in user

/** GET /api/users/directory – active users to share documents with (name, email, role only). */
exports.directory = asyncHandler(async (req, res) => {
  const { q } = matchedData(req, { locations: ['query'] });
  const filter = { isActive: true, _id: { $ne: req.user._id } };
  if (q) filter.$or = [{ name: new RegExp(escapeRegex(q), 'i') }, { email: new RegExp(escapeRegex(q), 'i') }];
  const users = await User.find(filter).select('name email role department').sort({ name: 1 }).limit(20);
  res.json({ success: true, users });
});

/** PUT /api/users/me – change my own name and department (not my role or status). */
exports.updateMe = asyncHandler(async (req, res) => {
  const data = matchedData(req, { locations: ['body'] });
  const user = await findUser(req.user._id);
  if (data.name !== undefined) user.name = data.name;
  if (data.department !== undefined) user.department = data.department || undefined;
  await user.save();
  await audit.log(req, 'user.profile_update', { targetType: 'User', _id: user._id, email: user.email });
  res.json({ success: true, user });
});

/** PUT /api/users/me/password – change my password; other devices are signed out. */
exports.changeMyPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = matchedData(req, { locations: ['body'] });
  const user = await User.findById(req.user._id).select('+password');

  // Google-only accounts have no password yet and may set one without a current password.
  // 400, not 401: a wrong current password must not look like an expired session to the client.
  if (user.password) {
    if (!currentPassword) throw new AppError('Validation failed', 400, [{ field: 'currentPassword', message: 'Enter your current password' }]);
    if (!(await user.comparePassword(currentPassword))) throw new AppError('Validation failed', 400, [{ field: 'currentPassword', message: 'Current password is incorrect' }]);
    if (await user.comparePassword(newPassword)) throw new AppError('Validation failed', 400, [{ field: 'newPassword', message: 'New password must be different from the current one' }]);
  }

  user.password = newPassword;
  await user.save();
  await endSessions(user._id, req.sessionID);
  await audit.log(req, 'user.password_change', { targetType: 'User', _id: user._id, email: user.email });
  res.json({ success: true, message: 'Password updated. Other devices have been signed out.' });
});

// ---------------------------------------------------------------- admin only

/** GET /api/users – paginated, searchable list. */
exports.list = asyncHandler(async (req, res) => {
  const { q, role, page = 1, limit = 20 } = matchedData(req, { locations: ['query'] });
  const filter = {};
  if (q) filter.$or = [{ name: new RegExp(escapeRegex(q), 'i') }, { email: new RegExp(escapeRegex(q), 'i') }];
  if (role) filter.role = role;

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ success: true, users, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

/** POST /api/users – admin creates an account with any role. */
exports.create = asyncHandler(async (req, res) => {
  const { name, email, password, role, department } = matchedData(req, { locations: ['body'] });
  if (await User.exists({ email })) throw new AppError('An account with this email already exists', 409);
  const user = await User.create({ name, email, password, role, department: department || undefined });
  await audit.log(req, 'user.create', { targetType: 'User', _id: user._id, email: user.email }, { role });
  res.status(201).json({ success: true, user });
});

/** GET /api/users/:id – one user plus how many documents they own. */
exports.get = asyncHandler(async (req, res) => {
  const user = await findUser(req.params.id);
  const documentCount = await Document.countDocuments({ owner: user._id });
  res.json({ success: true, user, documentCount });
});

/** PUT /api/users/:id – change name, role, active flag, department, or reset the password. */
exports.update = asyncHandler(async (req, res) => {
  const data = matchedData(req, { locations: ['body'] });
  const user = await findUser(req.params.id);
  const self = user._id.equals(req.user._id);
  if (self && data.isActive === false) throw new AppError('You cannot deactivate your own account', 400);

  const before = { role: user.role, isActive: user.isActive };
  const changed = [];
  for (const key of ['name', 'role', 'isActive', 'department']) {
    if (data[key] === undefined) continue;
    const value = key === 'department' && data[key] === '' ? undefined : data[key]; // empty department clears it
    if (value !== user[key]) { user[key] = value; changed.push(key); }
  }
  if (data.password) { user.password = data.password; changed.push('password'); }
  if (!changed.length) return res.json({ success: true, user });

  await saveKeepingAnAdmin(user, before);
  // A reset password or deactivation signs the user out everywhere (except the admin's own session).
  if (changed.includes('password') || data.isActive === false) await endSessions(user._id, req.sessionID);
  await audit.log(req, 'user.update', { targetType: 'User', _id: user._id, email: user.email }, { changed, role: user.role, isActive: user.isActive });
  res.json({ success: true, user });
});

/** DELETE /api/users/:id – removes the user, their documents, stored files and chats. */
exports.remove = asyncHandler(async (req, res) => {
  const user = await findUser(req.params.id);
  if (user._id.equals(req.user._id)) throw new AppError('You cannot delete your own account', 400);

  // Deactivate first: this blocks new sign-ins and, if they were the last admin, is undone safely.
  const before = { role: user.role, isActive: user.isActive };
  user.isActive = false;
  await saveKeepingAnAdmin(user, before);
  await endSessions(user._id);

  // Gather owned document ids once so file cleanup, chat cleanup, and shared-access cleanup stay in sync.
  const docs = await Document.find({ owner: user._id }).select('storedName');
  const docIds = docs.map((d) => d._id);
  await Promise.all(docs.map((d) => fsp.unlink(path.join(UPLOAD_DIR, path.basename(d.storedName))).catch(() => {})));
  await Promise.all([
    Document.deleteMany({ owner: user._id }),
    ChatMessage.deleteMany({ $or: [{ user: user._id }, { document: { $in: docIds } }] }),
    Document.updateMany({ 'sharedWith.user': user._id }, { $pull: { sharedWith: { user: user._id } } }),
  ]);
  await user.deleteOne();
  await audit.log(req, 'user.delete', { targetType: 'User', _id: user._id, email: user.email }, { documentsDeleted: docIds.length });
  res.json({ success: true, message: `Deleted ${user.name} and ${docIds.length} document(s)` });
});
