import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, BadgeCheck, CheckCircle2, ClipboardCheck, Download, FileDown, Loader2, Pencil, Plus, RefreshCw, Send, Share2, Sparkles, Trash2, XCircle } from 'lucide-react';
import api, { errMsg, fmtDate, fmtDateTime, fmtSize } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ChatPanel from '../components/ChatPanel';
import { CATEGORIES, CategoryChip, ErrorBox, Modal, Spinner, Stamp } from '../components/ui';

export default function DocumentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const [doc, setDoc] = useState(null);
  const [perm, setPerm] = useState({});
  const [error, setError] = useState('');
  const [tab, setTab] = useState('overview');
  const [fields, setFields] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);
  const pollRef = useRef();

  const load = useCallback(async () => {
    try { const { data } = await api.get(`/documents/${id}`); setDoc(data.document); setPerm(data.permissions); setFields((f) => (dirty ? f : data.document.extractedFields.map((x) => ({ ...x })))); setError(''); }
    catch (e) { setError(errMsg(e)); }
  }, [id, dirty]);
  useEffect(() => { load(); }, [id]); // eslint-disable-line

  // poll while the AI is still reading the document
  useEffect(() => {
    clearInterval(pollRef.current);
    if (doc?.aiStatus === 'pending') pollRef.current = setInterval(load, 2500);
    return () => clearInterval(pollRef.current);
  }, [doc?.aiStatus, load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!doc) return <Spinner />;

  const isOwnerOrAdmin = perm.canEdit;
  const locked = doc.status === 'in_review';
  const canEditFields = isOwnerOrAdmin && !locked;
  const pending = doc.aiStatus === 'pending';

  const run = async (fn, okMsg) => { try { const r = await fn(); if (okMsg) toast.success(okMsg); return r; } catch (e) { toast.error(errMsg(e)); if (e?.response?.status === 409) load(); return null; } };

  const saveFields = async (verified) => {
    const clean = fields.filter((f) => f.key.trim());
    setSaving(true);
    const r = await run(() => api.put(`/documents/${id}`, { extractedFields: clean, fieldsVerified: verified, version: doc.__v }), verified ? 'Fields confirmed' : 'Changes saved');
    setSaving(false);
    if (r) { setDirty(false); setDoc({ ...doc, ...r.data.document, owner: doc.owner, sharedWith: doc.sharedWith, reviewer: doc.reviewer }); setFields(r.data.document.extractedFields.map((f) => ({ ...f }))); }
  };
  const submitForReview = async () => { const r = await run(() => api.post(`/documents/${id}/submit`), 'Submitted for review'); if (r) setDoc(r.data.document); };
  const reanalyze = async () => { const r = await run(() => api.post(`/documents/${id}/analyze`)); if (r) { setDirty(false); setDoc(r.data.document); } };
  const remove = async () => { const r = await run(() => api.delete(`/documents/${id}`), 'Document deleted'); if (r) navigate('/documents'); };

  const tabs = [['overview', 'Overview'], ...(perm.canAskAI ? [['ask', 'Ask AI']] : []), ['sharing', 'Sharing'], ['review', 'Review']];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2"><Stamp status={doc.status} /><CategoryChip category={doc.category} />{doc.fieldsVerified && <span className="flex items-center gap-1 text-xs font-semibold text-stamp-green"><BadgeCheck className="h-4 w-4" />Fields confirmed</span>}</div>
          <h1 className="page-title break-words">{doc.title}</h1>
          <p className="mt-1 text-sm text-muted">{doc.originalName} · {fmtSize(doc.size)} · {doc.wordCount.toLocaleString()} words · uploaded {fmtDate(doc.createdAt)} by {doc.owner?.name}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="btn-ghost btn-sm" href={`/api/documents/${id}/download`}><Download className="h-4 w-4" />Download</a>
          <div className="group relative">
            <button className="btn-ghost btn-sm" aria-haspopup="menu"><FileDown className="h-4 w-4" />Export data</button>
            <div className="invisible absolute right-0 z-10 mt-1 w-32 rounded-md border border-line bg-white py-1 text-sm shadow-lg group-focus-within:visible group-hover:visible" role="menu">
              {['csv', 'json', 'txt'].map((f) => <a key={f} role="menuitem" className="block px-3 py-1.5 uppercase hover:bg-paper" href={`/api/documents/${id}/export?format=${f}`}>{f}</a>)}
            </div>
          </div>
          {isOwnerOrAdmin && <button className="btn-ghost btn-sm" onClick={() => setModal('edit')} disabled={locked}><Pencil className="h-4 w-4" />Edit details</button>}
          {isOwnerOrAdmin && <button className="btn-danger btn-sm" onClick={() => setModal('delete')}><Trash2 className="h-4 w-4" />Delete</button>}
        </div>
      </div>

      {isOwnerOrAdmin && ['draft', 'rejected'].includes(doc.status) && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-brand p-4">
          <div><p className="font-semibold">{doc.status === 'rejected' ? 'Rejected – fix the issues and resubmit' : 'Ready to send for approval?'}</p><p className="text-sm text-muted">{doc.status === 'rejected' && doc.reviewNote ? `Reviewer note: ${doc.reviewNote}` : doc.fieldsVerified ? 'Your fields are confirmed. Submit this document to a manager for approval.' : 'Review the AI-extracted fields and confirm them before submitting.'}</p></div>
          <button className="btn-primary" onClick={submitForReview} disabled={pending || !doc.fieldsVerified}><Send className="h-4 w-4" />Submit for review</button>
        </div>
      )}
      {perm.canReview && doc.status === 'in_review' && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-stamp-amber p-4">
          <p className="font-semibold">This document is waiting for your decision.</p>
          <button className="btn-primary" onClick={() => setModal('review')}><ClipboardCheck className="h-4 w-4" />Review now</button>
        </div>
      )}

      <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px shrink-0 border-b-2 px-4 py-2 text-sm font-semibold ${tab === k ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-navy'}`}>{l}</button>)}
      </div>

      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <section className="card p-5">
            <div className="mb-2 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><Sparkles className="h-4 w-4 text-brand" />AI summary</h2>{isOwnerOrAdmin && !pending && !locked && <button onClick={reanalyze} className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline"><RefreshCw className="h-3.5 w-3.5" />Re-analyse</button>}</div>
            {pending ? <p className="flex items-center gap-2 py-6 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" />Reading the document and extracting key facts…</p> : (
              <>
                {doc.aiStatus !== 'done' && doc.aiError && <p className="mb-3 flex items-start gap-2 rounded-md bg-amber-50 p-2.5 text-xs text-stamp-amber"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{doc.aiStatus === 'skipped' ? 'Basic extraction used (no AI key configured).' : `AI analysis failed: ${doc.aiError}`}</p>}
                <p className="text-sm leading-relaxed">{doc.summary || 'No summary available.'}</p>
                {doc.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{doc.tags.map((t) => <span key={t} className="rounded-full bg-paper px-2.5 py-0.5 text-xs text-muted ring-1 ring-line">#{t}</span>)}</div>}
              </>
            )}
          </section>

          <section className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Key fields</h2>{!doc.fieldsVerified && fields.length > 0 && !pending && <span className="text-xs text-muted">Extracted by AI – please check before submitting</span>}</div>
            {pending ? <Spinner label="Extracting…" /> : fields.length === 0 && !canEditFields ? <p className="py-4 text-sm text-muted">No fields were extracted.</p> : (
              <div className="space-y-2">
                {fields.map((f, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1.4fr_auto] items-center gap-2">
                    <input className="input" aria-label="Field name" value={f.key} disabled={!canEditFields} maxLength={80} onChange={(e) => { const n = [...fields]; n[i] = { ...f, key: e.target.value }; setFields(n); setDirty(true); }} />
                    <input className="input" aria-label="Field value" value={f.value} disabled={!canEditFields} maxLength={500} onChange={(e) => { const n = [...fields]; n[i] = { ...f, value: e.target.value }; setFields(n); setDirty(true); }} />
                    {canEditFields && <button aria-label="Remove field" className="rounded p-2 text-muted hover:text-stamp-red" onClick={() => { setFields(fields.filter((_, j) => j !== i)); setDirty(true); }}><Trash2 className="h-4 w-4" /></button>}
                  </div>
                ))}
                {canEditFields && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <button className="btn-ghost btn-sm" onClick={() => { setFields([...fields, { key: '', value: '' }]); setDirty(true); }}><Plus className="h-4 w-4" />Add field</button>
                    <div className="flex gap-2">
                      {dirty && <button className="btn-ghost btn-sm" onClick={() => saveFields(false)} disabled={saving}>Save changes</button>}
                      {(dirty || !doc.fieldsVerified) && <button className="btn-primary btn-sm" onClick={() => saveFields(true)} disabled={saving}><CheckCircle2 className="h-4 w-4" />Confirm fields</button>}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'ask' && perm.canAskAI && <ChatPanel documentId={id} suggestions={['Summarise the key points', 'What are the important dates?', 'What amounts or fees are mentioned?', 'Are there any obligations or risks?']} />}
      {tab === 'sharing' && <Sharing doc={doc} canManage={isOwnerOrAdmin} onChange={setDoc} run={run} />}
      {tab === 'review' && <ReviewHistory doc={doc} />}

      <EditModal open={modal === 'edit'} doc={doc} onClose={() => setModal(null)} onSaved={(d) => { setDoc({ ...doc, ...d, owner: doc.owner, sharedWith: doc.sharedWith, reviewer: doc.reviewer }); setModal(null); toast.success('Details updated'); }} />
      <Modal open={modal === 'delete'} onClose={() => setModal(null)} title="Delete this document?">
        <p className="text-sm text-muted">“{doc.title}”, its file and its chat history will be permanently removed.</p>
        <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setModal(null)}>Keep it</button><button className="btn-danger" onClick={remove}>Delete document</button></div>
      </Modal>
      <ReviewModal open={modal === 'review'} doc={doc} onClose={() => setModal(null)} onDone={(d) => { setDoc(d); setModal(null); }} run={run} />
    </div>
  );
}

function EditModal({ open, doc, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setF({ title: doc.title, category: doc.category, tags: doc.tags.join(', '), summary: doc.summary }); }, [open, doc]);
  const save = async () => {
    if (!f.title?.trim()) return toast.error('Title is required');
    setBusy(true);
    try {
      const { data } = await api.put(`/documents/${doc._id}`, { title: f.title, category: f.category, summary: f.summary, tags: f.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 12), version: doc.__v });
      onSaved(data.document);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Edit details" wide>
      <div className="space-y-3">
        <div><label className="label" htmlFor="e-title">Title</label><input id="e-title" className="input" maxLength={150} value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="e-cat">Category</label><select id="e-cat" className="input capitalize" value={f.category || 'other'} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label className="label" htmlFor="e-tags">Tags (comma separated)</label><input id="e-tags" className="input" value={f.tags || ''} onChange={(e) => setF({ ...f, tags: e.target.value })} /></div>
        </div>
        <div><label className="label" htmlFor="e-sum">Summary</label><textarea id="e-sum" className="input min-h-28" maxLength={2000} value={f.summary || ''} onChange={(e) => setF({ ...f, summary: e.target.value })} /></div>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save} disabled={busy}>Save details</button></div>
    </Modal>
  );
}

function ReviewModal({ open, doc, onClose, onDone, run }) {
  const [decision, setDecision] = useState('approved');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const send = async () => {
    if (decision === 'rejected' && !note.trim()) return toast.error('Add a note explaining the rejection.');
    setBusy(true);
    const r = await run(() => api.post(`/documents/${doc._id}/review`, { decision, note }), decision === 'approved' ? 'Document approved' : 'Document rejected');
    setBusy(false);
    if (r) onDone(r.data.document);
  };
  return (
    <Modal open={open} onClose={onClose} title="Review document">
      <div className="mb-3 grid grid-cols-2 gap-2">
        {[['approved', 'Approve', CheckCircle2], ['rejected', 'Reject', XCircle]].map(([k, l, Icon]) => <button key={k} onClick={() => setDecision(k)} className={`flex items-center justify-center gap-2 rounded-md border-2 py-2 text-sm font-semibold ${decision === k ? (k === 'approved' ? 'border-stamp-green bg-green-50 text-stamp-green' : 'border-stamp-red bg-red-50 text-stamp-red') : 'border-line text-muted'}`}><Icon className="h-4 w-4" />{l}</button>)}
      </div>
      <label className="label" htmlFor="r-note">Note {decision === 'rejected' ? '(required)' : '(optional)'}</label>
      <textarea id="r-note" className="input min-h-24" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
      <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={send} disabled={busy}>Submit decision</button></div>
    </Modal>
  );
}

function ReviewHistory({ doc }) {
  const steps = [
    { label: 'Uploaded', when: doc.createdAt, detail: doc.owner?.name, done: true },
    { label: 'Submitted for review', when: doc.submittedAt, done: !!doc.submittedAt },
    { label: doc.status === 'rejected' ? 'Rejected' : 'Approved', when: doc.reviewedAt, detail: doc.reviewer ? `${doc.reviewer.name}${doc.reviewNote ? ` — “${doc.reviewNote}”` : ''}` : undefined, done: ['approved', 'rejected'].includes(doc.status) },
  ];
  return (
    <section className="card max-w-2xl p-5">
      <h2 className="mb-4 font-bold">Approval history</h2>
      <ol className="space-y-5 border-l-2 border-line pl-6">
        {steps.map((s) => (
          <li key={s.label} className="relative">
            <span className={`absolute -left-[33px] top-0.5 h-4 w-4 rounded-full border-2 ${s.done ? (s.label === 'Rejected' ? 'border-stamp-red bg-stamp-red' : 'border-brand bg-brand') : 'border-line bg-white'}`} />
            <p className={`text-sm font-semibold ${s.done ? '' : 'text-muted'}`}>{s.label}</p>
            {s.done ? <p className="text-xs text-muted">{fmtDateTime(s.when)}{s.detail ? ` · ${s.detail}` : ''}</p> : <p className="text-xs text-muted">Not yet</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Sharing({ doc, canManage, onChange, run }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [pick, setPick] = useState('');
  const [permission, setPermission] = useState('view');
  const [expires, setExpires] = useState('');

  useEffect(() => {
    if (!canManage) return undefined;
    const t = setTimeout(() => api.get('/users/directory', { params: { q } }).then(({ data }) => setResults(data.users)).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q, canManage]);

  const share = async () => {
    const r = await run(() => api.post(`/documents/${doc._id}/share`, { userId: pick, permission, expiresAt: expires ? new Date(`${expires}T23:59:59.999`).toISOString() : undefined }), 'Shared');
    if (r) { onChange(r.data.document); setPick(''); setExpires(''); }
  };
  const unshare = async (uid) => { const r = await run(() => api.delete(`/documents/${doc._id}/share/${uid}`), 'Access removed'); if (r) onChange(r.data.document); };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {canManage && (
        <section className="card space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-bold"><Share2 className="h-4 w-4 text-brand" />Share this document</h2>
          <input className="input" placeholder="Search people by name or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
          <select className="input" size={Math.min(5, Math.max(2, results.length))} value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Choose person">
            {results.map((u) => <option key={u._id} value={u._id}>{u.name} — {u.email} ({u.role})</option>)}
          </select>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="perm">Access</label><select id="perm" className="input" value={permission} onChange={(e) => setPermission(e.target.value)}><option value="view">Can view and ask AI</option><option value="comment">Can view only</option></select></div>
            <div><label className="label" htmlFor="exp">Access expires on (optional)</label><input id="exp" type="date" className="input" min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} value={expires} onChange={(e) => setExpires(e.target.value)} /></div>
          </div>
          <p className="text-xs text-muted">View-only access does not include Ask AI. The expiry date removes access; it is not the document’s due date.</p>
          <button className="btn-primary" disabled={!pick} onClick={share}>Share</button>
        </section>
      )}
      <section className="card p-5">
        <h2 className="mb-3 font-bold">People with access</h2>
        <ul className="divide-y divide-line text-sm">
          <li className="flex items-center justify-between py-2.5"><span><span className="font-semibold">{doc.owner?.name}</span><span className="block text-xs text-muted">{doc.owner?.email}</span></span><span className="text-xs text-muted">Owner</span></li>
          {doc.sharedWith.map((s) => (
            <li key={s.user?._id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0"><span className="font-semibold">{s.user?.name}</span><span className="block truncate text-xs text-muted">{s.user?.email} · { (s.permission === 'comment' ? 'View only' : 'View and ask AI') }{s.expiresAt ? ` · access expires ${fmtDate(s.expiresAt)}` : ''}</span></span>
              {canManage && <button className="btn-ghost btn-sm" onClick={() => unshare(s.user._id)}>Remove</button>}
            </li>
          ))}
        </ul>
        {doc.sharedWith.length === 0 && <p className="mt-2 text-sm text-muted">Only you can see this document (managers can see it once it is submitted for review).</p>}
      </section>
    </div>
  );
}