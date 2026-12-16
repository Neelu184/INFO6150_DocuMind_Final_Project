const fs = require('fs/promises');
const pdfParse = require('pdf-parse/lib/pdf-parse.js'); // import the lib directly (index.js runs debug code)
const mammoth = require('mammoth');
const ai = require('./ai.service');

// Returns plain text for any supported upload.
async function extractText(filePath, mimeType) {
  if (mimeType === 'application/pdf') {
    const buf = await fs.readFile(filePath);
    let text = '';
    try { text = (await pdfParse(buf)).text || ''; } catch { /* fall through to vision */ }
    if (text.trim().length < 40 && ai.isConfigured()) text = await ai.transcribe(buf, 'application/pdf'); // scanned PDF
    return text;
  }
  if (mimeType.includes('wordprocessingml')) return (await mammoth.extractRawText({ path: filePath })).value;
  if (mimeType.startsWith('image/')) {
    if (!ai.isConfigured()) throw new Error('Reading text from images needs GEMINI_API_KEY');
    return ai.transcribe(await fs.readFile(filePath), mimeType);
  }
  return fs.readFile(filePath, 'utf8'); // txt, md, csv
}

// Heuristic fallback used when no AI key is configured (or the AI call fails).
function basicAnalysis(text) {
  const sentences = text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]/g) || [text.slice(0, 300)];
  const lower = text.toLowerCase();
  const category = /invoice|amount due|bill to/.test(lower) ? 'invoice' : /agreement|hereby|party|term of/.test(lower) ? 'contract' : /policy|procedure|must|shall/.test(lower) ? 'policy' : /report|findings|summary/.test(lower) ? 'report' : 'other';
  const fields = [];
  const add = (key, re) => { const m = text.match(re); if (m) fields.push({ key, value: (m[1] || m[0]).trim() }); };
  add('Invoice / reference no.', /(?:invoice|ref(?:erence)?)\s*(?:no\.?|#|number)?\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-\/]{2,})/i);
  add('Date', /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2},? \d{4})\b/);
  add('Total amount', /(?:total|amount due)[^\d$₹€£]{0,20}([$₹€£]\s?[\d,]+(?:\.\d{2})?)/i);
  add('Email', /[\w.+-]+@[\w-]+\.[\w.-]+/);
  return { category, summary: sentences.slice(0, 3).join(' ').slice(0, 600), tags: [category], extractedFields: fields };
}

module.exports = { extractText, basicAnalysis };
