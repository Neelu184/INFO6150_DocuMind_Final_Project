const path = require('path');
const Document = require('../models/Document');
const ai = require('./ai.service');
const { extractText, basicAnalysis } = require('./extract.service');
const { UPLOAD_DIR } = require('../middleware/upload');

// Background pipeline: extract text -> AI summary/classification/fields -> save.
async function processDocument(id) {
  const doc = await Document.findById(id).select('+text');
  if (!doc) return;
  try {
    const raw = await extractText(path.join(UPLOAD_DIR, doc.storedName), doc.mimeType);
    const text = raw.replace(/\u0000/g, '').trim().slice(0, 200000);
    doc.text = text;
    doc.wordCount = text ? text.split(/\s+/).length : 0;
    if (!text) {
      doc.aiStatus = 'failed';
      doc.aiError = 'No readable text was found in this file.';
      return await doc.save();
    }
    let result;
    if (ai.isConfigured()) {
      try {
        result = await ai.analyze(text, doc.originalName);
        doc.aiStatus = 'done';
        doc.aiError = undefined;
      } catch (e) {
        result = basicAnalysis(text);
        doc.aiStatus = 'failed';
        doc.aiError = e.message;
      }
    } else {
      result = basicAnalysis(text);
      doc.aiStatus = 'skipped';
      doc.aiError = 'No GEMINI_API_KEY configured – basic extraction used.';
    }
    doc.summary = result.summary;
    if (doc.category === 'other') doc.category = result.category;
    doc.tags = result.tags;
    doc.extractedFields = result.extractedFields;
    doc.fieldsVerified = false;
    await doc.save();
  } catch (e) {
    doc.aiStatus = 'failed';
    doc.aiError = e.message;
    await doc.save().catch(() => {});
  }
}

module.exports = { processDocument };
