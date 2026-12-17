const User = require('../models/User');
const Document = require('../models/Document');
const ChatMessage = require('../models/ChatMessage');
const Activity = require('../models/Activity');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/admin/stats – system-wide analytics
exports.stats = asyncHandler(async (_req, res) => {
  // Include today plus the previous 13 days so the chart always has a 14-day window.
  const since = new Date(Date.now() - 13 * 24 * 3600 * 1000);
  since.setHours(0, 0, 0, 0);
  // Independent aggregates run together to avoid serial database round-trips for the dashboard.
  const [users, docsByStatus, docsByCategory, storage, perDay, chats, aiStatus] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
    Document.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Document.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]),
    Document.aggregate([{ $group: { _id: null, bytes: { $sum: '$size' }, words: { $sum: '$wordCount' }, n: { $sum: 1 } } }]),
    Document.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } }]),
    ChatMessage.countDocuments({ role: 'user' }),
    Document.aggregate([{ $group: { _id: '$aiStatus', n: { $sum: 1 } } }]),
  ]);
  const toMap = (a) => Object.fromEntries(a.map((x) => [x._id, x.n]));
  // Fill missing dates with zero later, so the chart has a continuous 14-day timeline.
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(since.getTime() + i * 24 * 3600 * 1000); return d.toISOString().slice(0, 10); });
  const perDayMap = toMap(perDay);
  res.json({
    success: true,
    users: toMap(users), totalUsers: users.reduce((s, x) => s + x.n, 0),
    docsByStatus: toMap(docsByStatus), docsByCategory: toMap(docsByCategory), aiStatus: toMap(aiStatus),
    totalDocuments: storage[0]?.n || 0, storageBytes: storage[0]?.bytes || 0, totalWords: storage[0]?.words || 0,
    questionsAsked: chats,
    uploadsPerDay: days.map((d) => ({ date: d, count: perDayMap[d] || 0 })),
  });
});

// GET /api/admin/activity?action=&page=&limit=
exports.activity = asyncHandler(async (req, res) => {
  const { action, page = 1, limit = 15 } = req.query;
  const filter = action ? { action: new RegExp(`^${action.replace(/[^\w.]/g, '')}`) } : {};
  const p = Math.max(1, +page), l = Math.min(100, Math.max(1, +limit));
  const [items, total] = await Promise.all([
    Activity.find(filter).sort('-createdAt').skip((p - 1) * l).limit(l).populate('user', 'name email role'),
    Activity.countDocuments(filter),
  ]);
  res.json({ success: true, items, total, page: p, pages: Math.ceil(total / l) || 1 });
});
