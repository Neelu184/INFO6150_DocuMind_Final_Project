import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle, ClipboardCheck } from 'lucide-react';
import api, { errMsg, fmtDate } from '../api';
import { useToast } from '../context/ToastContext';
import { CategoryChip, Empty, ErrorBox, Modal, Pagination, Spinner, Stamp } from '../components/ui';

export default function ReviewQueue() {
  const toast = useToast();
  const [tab, setTab] = useState('in_review');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [target, setTarget] = useState(null); // { doc, decision }
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => { setData(null); setError(''); api.get('/documents', { params: { scope: 'review', status: tab, page } }).then(({ data: d }) => setData(d)).catch((e) => setError(errMsg(e))); };
  useEffect(load, [tab, page]); // eslint-disable-line

  const decide = async () => {
    if (target.decision === 'rejected' && !note.trim()) return toast.error('Add a note explaining the rejection.');
    setBusy(true);
    try {
      await api.post(`/documents/${target.doc._id}/review`, { decision: target.decision, note });
      toast.success(target.decision === 'approved' ? 'Document approved' : 'Document rejected');
      setTarget(null); setNote(''); load();
    } catch (e) { toast.error(errMsg(e)); load(); setTarget(null); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div><h1 className="page-title">Review queue</h1><p className="mt-1 text-sm text-muted">Documents submitted for approval. Check the extracted fields before you decide.</p></div>
      <div className="flex gap-1 border-b border-line">
        {[['in_review', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected']].map(([k, l]) => <button key={k} onClick={() => { setTab(k); setPage(1); }} className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === k ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-navy'}`}>{l}</button>)}
      </div>

      {error ? <ErrorBox message={error} onRetry={load} /> : !data ? <Spinner /> : data.items.length === 0 ? <Empty icon={ClipboardCheck} title={tab === 'in_review' ? 'Nothing to review' : 'Nothing here yet'}>{tab === 'in_review' ? 'You are all caught up. New submissions will appear here.' : 'Documents you decide on will be listed here.'}</Empty> : (
        <>
          <ul className="space-y-3">
            {data.items.map((d) => (
              <li key={d._id} className="card flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1 basis-64">
                  <Link to={`/documents/${d._id}`} className="font-semibold hover:text-brand hover:underline">{d.title}</Link>
                  <p className="line-clamp-2 text-sm text-muted">{d.summary}</p>
                  <p className="mt-1 text-xs text-muted">From {d.owner?.name} · submitted {fmtDate(d.submittedAt)}</p>
                </div>
                <CategoryChip category={d.category} />
                {tab === 'in_review' ? (
                  <div className="flex gap-2">
                    <button className="btn-ghost btn-sm" onClick={() => { setTarget({ doc: d, decision: 'rejected' }); setNote(''); }}><XCircle className="h-4 w-4 text-stamp-red" />Reject</button>
                    <button className="btn-primary btn-sm" onClick={() => { setTarget({ doc: d, decision: 'approved' }); setNote(''); }}><CheckCircle2 className="h-4 w-4" />Approve</button>
                  </div>
                ) : <Stamp status={d.status} />}
              </li>
            ))}
          </ul>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}

      <Modal open={!!target} onClose={() => setTarget(null)} title={target?.decision === 'approved' ? 'Approve document' : 'Reject document'}>
        <p className="mb-3 text-sm text-muted">{target?.doc.title}</p>
        <label className="label" htmlFor="note">Note {target?.decision === 'approved' ? '(optional)' : '(required)'}</label>
        <textarea id="note" className="input min-h-24" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder={target?.decision === 'approved' ? 'Anything the owner should know?' : 'What needs to change?'} />
        <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setTarget(null)}>Cancel</button><button className={target?.decision === 'approved' ? 'btn-primary' : 'btn-danger'} disabled={busy} onClick={decide}>{target?.decision === 'approved' ? 'Approve' : 'Reject'}</button></div>
      </Modal>
    </div>
  );
}