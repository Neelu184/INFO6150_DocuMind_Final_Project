// Lightweight retrieval (TF-IDF style) so the chatbot only sends relevant excerpts to the LLM.
const STOP = new Set('the a an and or of to in on for with is are was were be by at as it this that from which what who when where how do does did can could should would i you we they my our your about into than then there their has have had not but if so'.split(' '));

const tokenize = (s) => (s.toLowerCase().match(/[a-z0-9$₹€£.\-]{2,}/g) || []).filter((t) => !STOP.has(t));

function chunkText(text, size = 900, overlap = 150) {
  const clean = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ');
  const chunks = [];
  for (let i = 0; i < clean.length; i += size - overlap) {
    chunks.push(clean.slice(i, i + size));
    if (i + size >= clean.length) break;
  }
  return chunks;
}

// docs: [{ _id, title, text }]  ->  top-k [{ documentId, title, text }]
function topChunks(docs, question, k = 6) {
  const all = [];
  docs.forEach((d) => chunkText(d.text || '').forEach((c) => all.push({ documentId: d._id, title: d.title, text: c, tokens: tokenize(c) })));
  if (!all.length) return [];
  const q = [...new Set(tokenize(question))];
  const df = {};
  q.forEach((t) => { df[t] = all.filter((c) => c.tokens.includes(t)).length; });
  all.forEach((c) => {
    const tf = {};
    c.tokens.forEach((t) => { tf[t] = (tf[t] || 0) + 1; });
    c.score = q.reduce((s, t) => s + (tf[t] ? (1 + Math.log(tf[t])) * Math.log(1 + all.length / (1 + df[t])) : 0), 0);
  });
  const ranked = all.sort((a, b) => b.score - a.score);
  const picked = ranked.filter((c) => c.score > 0).slice(0, k);
  // generic questions ("summarise this") match nothing – fall back to the opening of each document
  return (picked.length ? picked : docs.slice(0, 3).map((d) => ({ documentId: d._id, title: d.title, text: (d.text || '').slice(0, 2500) }))).map(({ documentId, title, text }) => ({ documentId, title, text }));
}

module.exports = { topChunks, chunkText };
