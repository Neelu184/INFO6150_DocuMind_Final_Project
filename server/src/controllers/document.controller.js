const fs = require('fs/promises');
const path = require('path');
const Document = require('../models/Document');
const ChatMessage = require('../models/ChatMessage');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');
const audit = require('../services/audit.service');
const { processDocument } = require('../services/processing.service');
const { UPLOAD_DIR } = require('../middleware/upload');

// Reuse the same safe display fields whenever a document is returned; never expose full user records.
const POPULATE = [
  { path: 'owner', select: 'name email' },
  { path: 'reviewer', select: 'name email' },
  { path: 'sharedWith.user', select: 'name email role' },
];
const REVIEW_STATES = ['in_review', 'approved', 'rejected'];
const idOf = (x) => String(x?._id || x);
const isOwner = (doc, u) => idOf(doc.owner) === idOf(u);

// Central read-access rule: admins and owners always see the document; managers see review items;
// other users need an active share. An expired share stops granting access immediately.
function canView(doc, user) {
  if (user.role === 'admin' || isOwner(doc, user._id)) return true;
  if (user.role === 'manager' && REVIEW_STATES.includes(doc.status)) return true; // reviewers see submitted docs
  return doc.sharedWith.some((s) => idOf(s.user) === idOf(user._id) && (!s.expiresAt || s.expiresAt > new Date()));
}

// AI access is checked separately from read access so document visibility does not automatically
// grant every capability. Shared users must meet the permission rule below.
function canAskAI(doc, user) {
  if (user.role === 'admin' || isOwner(doc, user._id)) return true;
  if (user.role === 'manager' && REVIEW_STATES.includes(doc.status)) return true;
  return doc.sharedWith.some((s) => idOf(s.user) === idOf(user._id) && s.permission === 'view' && (!s.expiresAt || s.expiresAt > new Date()));
}

// Keep lookup and authorization in one place so individual routes cannot forget the access check.
// `withText` opts into the large extracted-text field, which the schema normally excludes.
async function loadDoc(req, { edit = false, withText = false } = {}) {
  let q = Document.findById(req.params.id).populate(POPULATE);
  if (withText) q = q.select('+text');
  const doc = await q;
  if (!doc) throw new AppError('Document not found', 404);
  if (!canView(doc, req.user)) throw new AppError('You do not have access to this document', 403);
  if (edit && !(isOwner(doc, req.user._id) || req.user.role === 'admin')) throw new AppError('Only the owner or an administrator can do that', 403);
  return doc;
}

const removeFile = (doc) => fs.unlink(path.join(UPLOAD_DIR, doc.storedName)).catch(() => {});

exports.upload = asyncHandler(async (req, res) => {
  const f = req.file;
  const category = Document.CATEGORIES.includes(req.body.category) ? req.body.category : undefined;
  const title = (req.body.title || path.parse(f.originalname).name).trim().slice(0, 150);
  const doc = await Document.create({ title, originalName: f.originalname, storedName: f.filename, mimeType: f.mimetype, size: f.size, owner: req.user._id, category });
  await audit.log(req, 'document.upload', { ...doc.toObject(), targetType: 'Document' }, { size: f.size });
  // Processing runs in the background so the upload response is quick; the UI checks aiStatus for completion.
  processDocument(doc._id).catch((e) => console.error('processing failed', e));
  res.status(201).json({ success: true, document: doc });
});

exports.list = asyncHandler(async (req, res) => {
  const { scope = 'mine', q, status, category, page = 1, limit = 12 } = req.query;
  const uid = req.user._id;
  let filter;
  // Shared results exclude expired invitations at query time, not just when a document is opened.
  if (scope === 'shared') filter = { sharedWith: { $elemMatch: { user: uid, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] } } };
  else if (scope === 'review') {
    if (!['admin', 'manager'].includes(req.user.role)) throw new AppError('Only managers and administrators can review documents', 403);
    filter = { status: status || 'in_review', owner: { $ne: uid } };
  } else if (scope === 'all') {
    if (req.user.role !== 'admin') throw new AppError('Only administrators can view all documents', 403);
    filter = {};
  } else filter = { owner: uid };
  if (status && scope !== 'review') filter.status = status;
  if (category) filter.category = category;
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$and = [{ $or: [{ title: rx }, { originalName: rx }, { summary: rx }, { tags: rx }, { 'extractedFields.value': rx }] }];
  }
  const p = Math.max(1, +page), l = Math.min(50, Math.max(1, +limit));
  const [items, total] = await Promise.all([
    Document.find(filter).sort('-createdAt').skip((p - 1) * l).limit(l).populate('owner', 'name email'),
    Document.countDocuments(filter),
  ]);
  res.json({ success: true, items, total, page: p, pages: Math.ceil(total / l) || 1 });
});

exports.get = asyncHandler(async (req, res) => {
  const doc = await loadDoc(req);
  res.json({ success: true, document: doc, permissions: { canEdit: isOwner(doc, req.user._id) || req.user.role === 'admin', canReview: ['admin', 'manager'].includes(req.user.role) && !isOwner(doc, req.user._id), canAskAI: canAskAI(doc, req.user) } });
});

exports.update = asyncHandler(async (req, res) => {
  const doc = await loadDoc(req, { edit: true });
  if (doc.status === 'in_review') throw new AppError('This document is awaiting review and cannot be edited', 409);
  // Optimistic concurrency: reject a stale editor instead of silently overwriting another user's newer save.
  if (req.body.version !== undefined && Number(req.body.version) !== doc.__v) throw new AppError('This document was changed by someone else. Reload and try again.', 409);
  ['title', 'category', 'tags', 'summary', 'extractedFields', 'fieldsVerified'].forEach((k) => { if (req.body[k] !== undefined) doc.set(k, req.body[k]); });
  // Any manual change to extracted facts invalidates the previous verification unless the client
  // explicitly submits a new verification value in the same request.
  if (req.body.extractedFields !== undefined && req.body.fieldsVerified === undefined) doc.fieldsVerified = false;
  await doc.save();
  await audit.log(req, 'document.update', { ...doc.toObject(), targetType: 'Document' });
  res.json({ success: true, document: doc });
});

exports.remove = asyncHandler(async (req, res) => {
  const doc = await loadDoc(req, { edit: true });
  await removeFile(doc);
  await ChatMessage.deleteMany({ document: doc._id });
  await doc.deleteOne();
  await audit.log(req, 'document.delete', { ...doc.toObject(), targetType: 'Document' });
  res.json({ success: true, message: 'Document deleted' });
});

exports.download = asyncHandler(async (req, res) => {
  const doc = await loadDoc(req);
  await audit.log(req, 'document.download', { ...doc.toObject(), targetType: 'Document' });
  res.download(path.join(UPLOAD_DIR, doc.storedName), doc.originalName, (err) => {
    if (err && !res.headersSent) res.status(404).json({ success: false, message: 'The stored file is missing' });
  });
});

exports.exportData = asyncHandler(async (req, res) => {
  const doc = await loadDoc(req);
  const format = ['csv', 'json', 'txt'].includes(req.query.format) ? req.query.format : 'csv';
  const base = doc.title.replace(/[^\w\-]+/g, '_').slice(0, 60) || 'document';
  const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  await audit.log(req, 'document.export', { ...doc.toObject(), targetType: 'Document' }, { format });
  if (format === 'json') {
    res.setHeader('Content-Disposition', `attachment; filename="${base}.json"`);
    return res.json({ title: doc.title, category: doc.category, status: doc.status, summary: doc.summary, tags: doc.tags, fields: doc.extractedFields });
  }
  if (format === 'txt') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${base}.txt"`);
    return res.send([`${doc.title}`, `Category: ${doc.category}   Status: ${doc.status}`, '', 'SUMMARY', doc.summary, '', 'KEY FIELDS', ...doc.extractedFields.map((f) => `- ${f.key}: ${f.value}`)].join('\n'));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${base}.csv"`);
  res.send(['Field,Value', ...doc.extractedFields.map((f) => `${csvCell(f.key)},${csvCell(f.value)}`)].join('\n'));
});

exports.analyze = asyncHandler(async (req, res) => {
  const doc = await loadDoc(req, { edit: true });
  if (doc.status === 'in_review') throw new AppError('This document is awaiting review', 409);
  doc.aiStatus = 'pending';
  await doc.save();
  processDocument(doc._id).catch((e) => console.error(e));
  await audit.log(req, 'document.reanalyze', { ...doc.toObject(), targetType: 'Document' });
  res.status(202).json({ success: true, document: doc });
});

exports.share = asyncHandler(async (req, res) => {
  const doc = await loadDoc(req, { edit: true });
  const target = await User.findOne({ _id: req.body.userId, isActive: true });
  if (!target) throw new AppError('User not found', 404);
  if (isOwner(doc, target._id)) throw new AppError('The owner already has access', 400);
  // Reject an already-expired share; the same expiry is enforced by read/AI access checks.
  if (req.body.expiresAt && new Date(req.body.expiresAt) <= new Date()) throw new AppError('Expiry must be in the future', 400);
  const entry = { user: target._id, permission: req.body.permission || 'view', sharedAt: new Date(), expiresAt: req.body.expiresAt || undefined };
  // Sharing again updates that person's existing permission/expiry instead of creating duplicate entries.
  const existing = doc.sharedWith.find((s) => idOf(s.user) === idOf(target._id));
  if (existing) Object.assign(existing, entry); else doc.sharedWith.push(entry);
  await doc.save();
  await doc.populate(POPULATE);
  await audit.log(req, 'document.share', { ...doc.toObject(), targetType: 'Document' }, { with: target.email });
  res.json({ success: true, document: doc });
});

exports.unshare = asyncHandler(async (req, res) => {
  const doc = await loadDoc(req, { edit: true });
  doc.sharedWith = doc.sharedWith.filter((s) => idOf(s.user) !== req.params.userId);
  await doc.save();
  await doc.populate(POPULATE);
  await audit.log(req, 'document.unshare', { ...doc.toObject(), targetType: 'Document' });
  res.json({ success: true, document: doc });
});

exports.submit = asyncHandler(async (req, res) => {
  const doc = await loadDoc(req, { edit: true });
  if (doc.aiStatus === 'pending') throw new AppError('Wait for the AI analysis to finish before submitting', 409);
  if (!doc.fieldsVerified) throw new AppError('Confirm the extracted fields before submitting this document for review', 409);
  // Only draft/rejected documents may enter review. Including the allowed prior states in the database
  // filter makes this transition atomic, even if two submit requests arrive together.
  const updated = await Document.findOneAndUpdate(
    { _id: doc._id, status: { $in: ['draft', 'rejected'] } }, // atomic guard against double-submit
    { status: 'in_review', submittedAt: new Date(), reviewer: null, reviewNote: null, reviewedAt: null },
    { new: true }
  ).populate(POPULATE);
  if (!updated) throw new AppError('Only draft or rejected documents can be submitted', 409);
  await audit.log(req, 'document.submit', { ...updated.toObject(), targetType: 'Document' });
  res.json({ success: true, document: updated });
});

exports.review = asyncHandler(async (req, res) => {
  const doc = await loadDoc(req);
  if (isOwner(doc, req.user._id)) throw new AppError('You cannot review your own document', 403);
  const { decision, note } = req.body;
  // Compare-and-set transition: only a document still in review can be decided, so a second reviewer
  // receives a conflict rather than overwriting the first reviewer's decision.
  const updated = await Document.findOneAndUpdate(
    { _id: doc._id, status: 'in_review' }, // atomic: two reviewers cannot both decide
    { status: decision, reviewer: req.user._id, reviewNote: note || '', reviewedAt: new Date() },
    { new: true }
  ).populate(POPULATE);
  if (!updated) throw new AppError('This document is not awaiting review (someone may have already decided)', 409);
  await audit.log(req, `document.${decision}`, { ...updated.toObject(), targetType: 'Document' }, { note });
  res.json({ success: true, document: updated });
});

// Date fields such as "Due date" or "Expiry" that are overdue or fall within the next 30 days.
const DATE_KEY = /due|expir|renew|deadline|end date|valid (until|through|to)/i;
async function dueAlerts(uid) {
  const docs = await Document.find({ owner: uid, 'extractedFields.key': DATE_KEY }).select('title extractedFields');
  const today = new Date().setUTCHours(0, 0, 0, 0);
  return docs.flatMap((d) => d.extractedFields.filter((f) => DATE_KEY.test(f.key)).map((f) => {
    const text = String(f.value || '').trim();
    const iso = text.match(/\d{4}-\d{2}-\d{2}/);
    // Only full dates with a four-digit year; values such as "Net 30" are skipped.
    const time = iso ? Date.parse(iso[0]) : /\b20\d{2}\b/.test(text) ? Date.parse(`${text} UTC`) : NaN;
    const days = Math.round((time - today) / 86400000);
    return { documentId: d._id, title: d.title, label: f.key, date: new Date(time || 0), days };
  })).filter((a) => a.days <= 30).sort((a, b) => a.days - b.days).slice(0, 8);
}

// GET /api/documents/stats – personal dashboard numbers
exports.stats = asyncHandler(async (req, res) => {
  const uid = req.user._id;
  // $facet computes the dashboard breakdowns from one owner-filtered collection pass.
  const [agg] = await Document.aggregate([
    { $match: { owner: uid } },
    { $facet: {
      byStatus: [{ $group: { _id: '$status', n: { $sum: 1 } } }],
      byCategory: [{ $group: { _id: '$category', n: { $sum: 1 } } }],
      storage: [{ $group: { _id: null, bytes: { $sum: '$size' } } }],
    } },
  ]);
  const alerts = await dueAlerts(uid);
  const [shared, pendingReview, recent] = await Promise.all([
    Document.countDocuments({ sharedWith: { $elemMatch: { user: uid, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] } } }),
    ['admin', 'manager'].includes(req.user.role) ? Document.countDocuments({ status: 'in_review', owner: { $ne: uid } }) : 0,
    Document.find({ owner: uid }).sort('-createdAt').limit(5),
  ]);
  const toMap = (arr) => Object.fromEntries(arr.map((x) => [x._id, x.n]));
  res.json({ success: true, byStatus: toMap(agg.byStatus), byCategory: toMap(agg.byCategory), storageBytes: agg.storage[0]?.bytes || 0, shared, pendingReview, recent, alerts });
});
