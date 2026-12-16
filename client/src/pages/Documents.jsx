import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, UploadCloud, FileSearch } from 'lucide-react';
import api, { errMsg, fmtDate, fmtSize } from '../api';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES, CategoryChip, Empty, ErrorBox, FileIcon, Pagination, STATUS, Spinner, Stamp } from '../components/ui';

export default function Documents() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const scope = params.get('scope') || 'mine';
  const status = params.get('status') || '';
  const category = params.get('category') || '';
  const page = Number(params.get('page') || 1);
  const [q, setQ] = useState(params.get('q') || '');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const set = (patch) => { const next = new URLSearchParams(params); Object.entries({ page: 1, ...patch }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k))); setParams(next); };

  useEffect(() => { const t = setTimeout(() => { if (q !== (params.get('q') || '')) set({ q }); }, 350); return () => clearTimeout(t); }, [q]); // eslint-disable-line

  useEffect(() => {
    setData(null); setError('');
    api.get('/documents', { params: { scope, status, category, page, q: params.get('q') || undefined } }).then(({ data: d }) => setData(d)).catch((e) => setError(errMsg(e)));
  }, [scope, status, category, page, params.get('q')]); // eslint-disable-line

  const tabs = [['mine', 'My documents'], ['shared', 'Shared with me'], ...(user.role === 'admin' ? [['all', 'All documents']] : [])];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Documents</h1>
        <Link to="/upload" className="btn-primary"><UploadCloud className="h-4 w-4" />Upload</Link>
      </div>

      <div className="flex gap-1 border-b border-line">
        {tabs.map(([k, label]) => (
          <button key={k} onClick={() => set({ scope: k === 'mine' ? '' : k })} className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${scope === k ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-navy'}`}>{label}</button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" /><input className="input pl-9" placeholder="Search titles, summaries, tags, extracted values…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search documents" /></div>
        <select className="input sm:w-40" value={status} onChange={(e) => set({ status: e.target.value })} aria-label="Filter by status"><option value="">All statuses</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <select className="input sm:w-40" value={category} onChange={(e) => set({ category: e.target.value })} aria-label="Filter by category"><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}</select>
      </div>

      {error ? <ErrorBox message={error} /> : !data ? <Spinner /> : data.items.length === 0 ? (
        <Empty icon={FileSearch} title="No documents found">{params.get('q') || status || category ? 'Try removing a filter or searching for something else.' : scope === 'shared' ? 'Nothing has been shared with you yet.' : 'Upload your first document to get started.'}</Empty>
      ) : (
        <>
          <ul className="card divide-y divide-line">
            {data.items.map((d) => (
              <li key={d._id}>
                <Link to={`/documents/${d._id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 hover:bg-paper">
                  <FileIcon mime={d.mimeType} className="h-6 w-6 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate font-semibold">{d.title}</p>
                    <p className="line-clamp-1 text-sm text-muted">{d.summary || (d.aiStatus === 'pending' ? 'Analysing…' : 'No summary')}</p>
                    <p className="mt-0.5 text-xs text-muted">{scope !== 'mine' && `${d.owner?.name} · `}{fmtDate(d.createdAt)} · {fmtSize(d.size)}</p>
                  </div>
                  <div className="flex items-center gap-3"><CategoryChip category={d.category} /><Stamp status={d.status} /></div>
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">{data.total} document{data.total === 1 ? '' : 's'}</p>
          <Pagination page={data.page} pages={data.pages} onChange={(p) => set({ page: p })} />
        </>
      )}
    </div>
  );
}