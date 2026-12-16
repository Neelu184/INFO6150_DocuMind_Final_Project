const path = require('path');
const Document = require('../models/Document');
const ai = require('./ai.service');
const { extractText, basicAnalysis } = require('./extract.service');
const { UPLOAD_DIR } = require('../middleware/upload');

// Background pipeline: extract text -> AI summary/classification/fields -> save.
// Use targeted atomic updates instead of saving the originally loaded document.
// Sharing or editing may update that document while Gemini is processing it.
async function processDocument(id) {
  const doc = await Document.findById(id).select('storedName mimeType originalName category');
  if (!doc) return;

  try {
    const raw = await extractText(path.join(UPLOAD_DIR, doc.storedName), doc.mimeType);
    const text = raw.replace(/\u0000/g, '').trim().slice(0, 200000);
    const wordCount = text ? text.split(/\s+/).length : 0;

    if (!text) {
      await Document.updateOne(
        { _id: id },
        {
          $set: {
            text,
            wordCount,
            aiStatus: 'failed',
            aiError: 'No readable text was found in this file.',
          },
        },
        { runValidators: true }
      );
      return;
    }

    let result;
    let aiStatus;
    let aiError;

    if (ai.isConfigured()) {
      try {
        result = await ai.analyze(text, doc.originalName);
        aiStatus = 'done';
      } catch (e) {
        result = basicAnalysis(text);
        aiStatus = 'failed';
        aiError = e.message;
      }
    } else {
      result = basicAnalysis(text);
      aiStatus = 'skipped';
      aiError = 'No GEMINI_API_KEY configured – basic extraction used.';
    }

    const fieldsToSet = {
      text,
      wordCount,
      aiStatus,
      summary: result.summary,
      tags: result.tags,
      extractedFields: result.extractedFields,
      fieldsVerified: false,
    };
    if (aiError) fieldsToSet.aiError = aiError;

    const update = { $set: fieldsToSet };
    if (!aiError) update.$unset = { aiError: 1 };

    // Do not overwrite a category that a user changed while AI was running.
    await Document.updateOne({ _id: id }, update, { runValidators: true });
    if (doc.category === 'other' && result.category) {
      await Document.updateOne(
        { _id: id, category: 'other' },
        { $set: { category: result.category } },
        { runValidators: true }
      );
    }
  } catch (e) {
    await Document.updateOne(
      { _id: id },
      { $set: { aiStatus: 'failed', aiError: e.message } },
      { runValidators: true }
    ).catch((updateError) => console.error('Could not save document processing error', updateError));
  }
}

module.exports = { processDocument };
