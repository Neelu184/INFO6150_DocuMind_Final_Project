import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { Send, Sparkles, Trash2, Loader2, FileText } from 'lucide-react';
import api, { errMsg } from '../api';
import { useToast } from '../context/ToastContext';

// Chat UI used for a single document (documentId set) or the whole workspace (omitted).
export default function ChatPanel({ documentId, suggestions = [], height = 'h-[520px]' }) {
  const toast = useToast();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(true);
  const endRef = useRef(null);

  useEffect(() => {
    api.get('/chat/history', { params: { documentId } }).then(({ data }) => { setMessages(data.messages); setAiConfigured(data.aiConfigured); }).catch((e) => toast.error(errMsg(e)));
  }, [documentId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);

  const send = async (text) => {
    const q = (text ?? input).trim();
    if (q.length < 2 || busy) return;
    setInput('');
    setMessages((m) => [...m, { _id: `tmp-${Date.now()}`, role: 'user', content: q }]);
    setBusy(true);
    try {
      const { data } = await api.post('/chat', { message: q, documentId });
      setMessages((m) => [...m, data.message]);
    } catch (e) {
      setMessages((m) => [...m, { _id: `err-${Date.now()}`, role: 'assistant', error: true, content: errMsg(e) }]);
    } finally { setBusy(false); }
  };

  const clear = async () => {
    try { await api.delete('/chat/history', { params: { documentId } }); setMessages([]); toast.success('Conversation cleared'); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className={`card flex flex-col ${height}`}>
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-brand" />{documentId ? 'Ask this document' : 'Ask all your documents'}</p>
        {messages.length > 0 && <button onClick={clear} className="flex items-center gap-1 text-xs text-muted hover:text-stamp-red"><Trash2 className="h-3.5 w-3.5" />Clear</button>}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        {!aiConfigured && <p className="rounded-md bg-amber-50 p-3 text-sm text-stamp-amber">The AI assistant needs a Gemini API key. Add <code>GEMINI_API_KEY</code> to <code>server/.env</code> and restart the server.</p>}
        {messages.length === 0 && (
          <div className="py-6 text-center text-sm text-muted">
            <p className="mb-3">Answers are grounded in your documents, with the sources shown.</p>
            <div className="flex flex-wrap justify-center gap-2">{suggestions.map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-navy hover:border-brand hover:text-brand">{s}</button>)}</div>
          </div>
        )}
        {messages.map((m) => (
          <div key={m._id} className={m.role === 'user' ? 'flex justify-end' : ''}>
            <div className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-sm ${m.role === 'user' ? 'bg-navy text-white' : m.error ? 'border border-stamp-red/30 bg-red-50 text-stamp-red' : 'border border-line bg-paper'}`}>
              {m.role === 'user' ? m.content : (
                <>
                  <div className="prose-sm space-y-2 [&_li]:ml-4 [&_li]:list-disc [&_p]:leading-relaxed [&_strong]:font-semibold"><ReactMarkdown>{m.content}</ReactMarkdown></div>
                  {m.sources?.length > 0 && (
                    <div className="mt-2 border-t border-line pt-2">
                      <p className="mb-1 text-xs font-medium text-muted">Sources</p>
                      <div className="flex flex-wrap gap-1.5">{m.sources.map((s, i) => (
                        <Link key={s.documentId} to={`/documents/${s.documentId}`} title={s.snippet} className="marker inline-flex max-w-full items-center gap-1 text-xs hover:brightness-95"><FileText className="h-3 w-3 shrink-0" /><span className="truncate">[{i + 1}] {s.title}</span></Link>
                      ))}</div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
        {busy && <div className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" />Reading your documents…</div>}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2 border-t border-line p-3">
        <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask a question…" maxLength={1500} aria-label="Your question" disabled={!aiConfigured} />
        <button className="btn-primary shrink-0" disabled={busy || input.trim().length < 2 || !aiConfigured} aria-label="Send"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}
