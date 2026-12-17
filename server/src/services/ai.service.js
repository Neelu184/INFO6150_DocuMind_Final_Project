// Google Gemini integration (free-tier friendly). Uses the REST API directly – no SDK needed.
const AppError = require('../utils/AppError');

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const CATEGORIES = ['invoice', 'contract', 'policy', 'form', 'report', 'other'];

const isConfigured = () => Boolean(process.env.GEMINI_API_KEY);
// Try the configured model first, then known fallbacks if the API no longer recognizes it.
// A 404 advances to the next model; transient network/429/5xx failures are retried before moving on.
const models = () => [...new Set([process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-flash-lite-latest'])];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function generate({ system, contents, json = false, temperature = 0.2 }) {
  if (!isConfigured()) throw new AppError('AI is not configured. Add GEMINI_API_KEY to server/.env', 503);
  let lastErr;
  for (const model of models()) {
    for (let attempt = 0; attempt < 3; attempt++) {
      let res;
      try {
        res = await fetch(`${BASE}/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
          body: JSON.stringify({
            systemInstruction: system ? { parts: [{ text: system }] } : undefined,
            contents,
            generationConfig: { temperature, ...(json ? { responseMimeType: 'application/json' } : {}) },
          }),
        });
      } catch (e) {
        lastErr = new AppError(`Could not reach the Gemini API: ${e.message}`, 502);
        await sleep(800 * (attempt + 1));
        continue;
      }
      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
        if (!text) throw new AppError('The AI returned an empty response (it may have been blocked by safety filters).', 502);
        return text;
      }
      const body = await res.text();
      const err = new AppError(`Gemini API error ${res.status}: ${body.slice(0, 200)}`, res.status === 429 ? 429 : 502);
      // Model not found -> try the next model, but preserve an earlier transient/busy error for the final response.
      if (res.status === 404) { lastErr = lastErr || err; break; }
      lastErr = err;
      if (res.status === 429 || res.status >= 500) { await sleep(1500 * (attempt + 1)); continue; }
      throw lastErr; // 400/401/403 – retrying will not help
    }
  }
  throw lastErr || new AppError('AI request failed', 502);
}

const parseJSON = (raw) => JSON.parse(raw.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim());

// Summarise + classify + extract key fields in a single call.
async function analyze(text, filename) {
  const prompt = `Analyse this document (file name: "${filename}").
Return ONLY JSON with this exact shape:
{"title": "short descriptive title", "category": one of ${JSON.stringify(CATEGORIES)}, "summary": "3-5 clear sentences", "tags": ["up to 6 lowercase keywords"], "fields": [{"key": "Field name", "value": "Value exactly as written"}]}
Rules for "fields": extract up to 15 of the most important facts (e.g. parties, dates, amounts, totals, invoice/contract numbers, deadlines, obligations, policy owners). Never invent values; skip anything not present.

DOCUMENT:
"""
${text.slice(0, 60000)}
"""`;
  const raw = await generate({ system: 'You are a precise document analyst. Output valid JSON only.', contents: [{ role: 'user', parts: [{ text: prompt }] }], json: true });
  const r = parseJSON(raw);
  return {
    title: typeof r.title === 'string' ? r.title.slice(0, 150) : undefined,
    category: CATEGORIES.includes(r.category) ? r.category : 'other',
    summary: String(r.summary || '').slice(0, 2000),
    tags: (Array.isArray(r.tags) ? r.tags : []).slice(0, 6).map((t) => String(t).toLowerCase().slice(0, 30)),
    extractedFields: (Array.isArray(r.fields) ? r.fields : []).slice(0, 15).filter((f) => f && f.key && f.value).map((f) => ({ key: String(f.key).slice(0, 80), value: String(f.value).slice(0, 500) })),
  };
}

// Read text out of scans / images / image-only PDFs with Gemini's multimodal input.
async function transcribe(buffer, mimeType) {
  return generate({
    system: 'You transcribe documents faithfully.',
    contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mimeType, data: buffer.toString('base64') } }, { text: 'Transcribe all text in this file. Preserve tables as plain text rows. Output only the text.' }] }],
    temperature: 0,
  });
}

// Answer a question using ONLY retrieved excerpts, with [n] citations.
async function answer(question, chunks, history = []) {
  const context = chunks.map((c, i) => `[${i + 1}] (${c.title})\n${c.text}`).join('\n\n---\n\n');
  const system = `You are DocuMind, an assistant that answers questions about the user's documents.
- Use ONLY the numbered excerpts provided. Cite sources inline like [1] or [2].
- If the answer is not in the excerpts, say you could not find it in the documents. Never guess.
- Be concise; use short bullet lists for multiple items.`;
  const contents = [
    ...history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    { role: 'user', parts: [{ text: `EXCERPTS:\n${context || '(no documents available)'}\n\nQUESTION: ${question}` }] },
  ];
  return generate({ system, contents, temperature: 0.3 });
}

module.exports = { isConfigured, analyze, transcribe, answer, CATEGORIES };
