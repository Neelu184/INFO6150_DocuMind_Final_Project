const Document = require('../models/Document');
const ChatMessage = require('../models/ChatMessage');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const ai = require('../services/ai.service');
const { topChunks } = require('../services/retrieval.service');
const audit = require('../services/audit.service');

// Same rule as canView in document.controller: managers only see documents that were submitted for review.
const REVIEW_STATES = ['in_review', 'approved', 'rejected'];

// Chat scope uses the active-share rule; expired shares are excluded from retrieval.
const accessible = (uid) => ({ $or: [{ owner: uid }, { sharedWith: { $elemMatch: { user: uid, permission: 'view', $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] } } }] });

const canAskAI = (doc, user) => {
  if (user.role === 'admin' || String(doc.owner) === String(user._id)) return true;
  if (user.role === 'manager' && REVIEW_STATES.includes(doc.status)) return true;
  return doc.sharedWith.some((s) => String(s.user) === String(user._id) && s.permission === 'view' && (!s.expiresAt || s.expiresAt > new Date()));
};

// Documents the question may draw from. documentId set -> single document; otherwise the user's whole workspace.
async function scopeDocs(req, documentId) {
  if (documentId) {
    const doc = await Document.findOne({ _id: documentId, ...accessible(req.user._id) }).select('+text');
    // admins may chat with any document; managers only with documents under review (never someone else's draft)
    // Owners/shared users are checked first. This fallback adds admin and manager review access
    // without allowing a manager to open another user's draft.
    const fallback = doc
      || (req.user.role === 'admin' ? await Document.findById(documentId).select('+text')
        : req.user.role === 'manager' ? await Document.findOne({ _id: documentId, status: { $in: REVIEW_STATES } }).select('+text')
          : null);
    if (!fallback) throw new AppError('Document not found or not shared with you', 404);
    if (!canAskAI(fallback, req.user)) throw new AppError('You have view-only access to this document. Ask AI is not included in your permission.', 403);
    return [fallback];
  }
  return Document.find({ ...accessible(req.user._id), text: { $exists: true, $ne: '' } }).select('+text').sort('-createdAt').limit(40);
}

// POST /api/chat   { message, documentId? }
exports.ask = asyncHandler(async (req, res) => {
  const { message, documentId } = req.body;
  if (!ai.isConfigured()) throw new AppError('The AI assistant is not configured yet. Add GEMINI_API_KEY to server/.env and restart the server.', 503);
  const docs = await scopeDocs(req, documentId);
  // Retrieve a small set of relevant text chunks instead of sending entire documents to Gemini.
  const chunks = topChunks(docs, message, documentId ? 8 : 6);
  // Load the six most recent turns, then reverse them so the model receives oldest-to-newest context.
  const history = (await ChatMessage.find({ user: req.user._id, document: documentId || null }).sort('-createdAt').limit(6)).reverse();
  let reply;
  try {
    reply = await ai.answer(message, chunks, history);
  } catch (e) {
    // Preserve intentional API errors; translate unexpected provider/runtime failures to HTTP 502.
    throw e instanceof AppError ? e : new AppError(`AI request failed: ${e.message}`, 502);
  }
  const sources = [...new Map(chunks.map((c) => [String(c.documentId), { documentId: c.documentId, title: c.title, snippet: c.text.slice(0, 220) }])).values()];
  await ChatMessage.create({ user: req.user._id, document: documentId || null, role: 'user', content: message });
  const saved = await ChatMessage.create({ user: req.user._id, document: documentId || null, role: 'assistant', content: reply, sources });
  await audit.log(req, 'chat.ask', { targetType: 'Chat', targetLabel: message.slice(0, 80) });
  res.json({ success: true, message: saved });
});

// GET /api/chat/history?documentId=
exports.history = asyncHandler(async (req, res) => {
  // A saved conversation can contain document content, so re-check current AI access
  // before returning it (sharing may have been removed or expired since the chat).
  if (req.query.documentId) await scopeDocs(req, req.query.documentId);
  const messages = await ChatMessage.find({ user: req.user._id, document: req.query.documentId || null }).sort('createdAt').limit(100);
  res.json({ success: true, messages, aiConfigured: ai.isConfigured() });
});

// DELETE /api/chat/history?documentId=
exports.clear = asyncHandler(async (req, res) => {
  // Apply the same access check before allowing document-specific history actions.
  if (req.query.documentId) await scopeDocs(req, req.query.documentId);
  await ChatMessage.deleteMany({ user: req.user._id, document: req.query.documentId || null });
  res.json({ success: true, message: 'Conversation cleared' });
});
