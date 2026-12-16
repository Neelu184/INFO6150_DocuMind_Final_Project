import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UploadCloud, Sparkles, ClipboardCheck, FileText, Share2, HardDrive } from 'lucide-react';
import api, { errMsg, fmtDate, fmtSize } from '../api';
import { useAuth } from '../context/AuthContext';
import { BarList, CATEGORIES, CategoryChip, Empty, ErrorBox, FileIcon, Spinner, Stamp } from '../components/ui';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const load = () => { setError(''); api.get('/documents/stats').then(({ data }) => setStats(data)).catch((e) => setError(errMsg(e))); };
  useEffect(load, []);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!stats) return <Spinner />;
  const total = Object.values(stats.byStatus).reduce((a, b) => a + b, 0);
  const isReviewer = ['manager', 'admin'].includes(user.role);

  const tiles = [
    { label: 'My documents', value: total, icon: FileText, to: '/documents' },
    { label: 'Shared with me', value: stats.shared, icon: Share2, to: '/documents?scope=shared' },
    isReviewer ? { label: 'Waiting for review', value: stats.pendingReview, icon: ClipboardCheck, to: '/review', hot: stats.pendingReview > 0 } : { label: 'In review', value: stats.byStatus.in_review || 0, icon: ClipboardCheck, to: '/documents?status=in_review' },
    { label: 'Storage used', value: fmtSize(stats.storageBytes), icon: HardDrive },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm text-muted">Good to see you</p><h1 className="page-title">{user.name.split(' ')[0]}'s workspace</h1></div>
        <div className="flex gap-2"><Link to="/upload" className="btn-primary"><UploadCloud className="h-4 w-4" />Upload document</Link><Link to="/assistant" className="btn-ghost"><Sparkles className="h-4 w-4" />Ask AI</Link></div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => {
          const body = (<><t.icon className={`mb-3 h-5 w-5 ${t.hot ? 'text-stamp-amber' : 'text-muted'}`} /><p className="font-display text-3xl font-extrabold">{t.value}</p><p className="text-sm text-muted">{t.label}</p></>);
          return t.to ? <Link key={t.label} to={t.to} className={`card p-4 transition-shadow hover:shadow-md ${t.hot ? 'ring-2 ring-hi' : ''}`}>{body}</Link> : <div key={t.label} className="card p-4">{body}</div>;
        })}
      </div>

      {stats.alerts?.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-2 font-bold">Due and expiring</h2>
          <ul className="divide-y divide-line">
            {stats.alerts.map((a) => (
              <li key={`${a.documentId}-${a.label}`}><Link to={`/documents/${a.documentId}`} className="flex flex-wrap justify-between gap-2 py-2 hover:bg-paper">
                <span><b>{a.title}</b> · {a.label}: {new Date(a.date).toLocaleDateString(undefined, { timeZone: 'UTC' })}</span>
                <span className={a.days < 0 ? 'font-semibold text-stamp-red' : 'font-semibold text-stamp-amber'}>{a.days < 0 ? `${-a.days} days overdue` : a.days === 0 ? 'Due today' : `In ${a.days} days`}</span>
              </Link></li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Recent uploads</h2><Link to="/documents" className="text-sm font-semibold text-brand hover:underline">View all</Link></div>
          {stats.recent.length === 0 ? (
            <Empty icon={UploadCloud} title="No documents yet">Upload an invoice, contract or policy and DocuMind will summarise it and pull out the key facts.<div className="mt-4"><Link to="/upload" className="btn-primary">Upload your first document</Link></div></Empty>
          ) : (
            <ul className="card divide-y divide-line">
              {stats.recent.map((d) => (
                <li key={d._id}><Link to={`/documents/${d._id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper">
                  <FileIcon mime={d.mimeType} className="h-5 w-5 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1"><p className="truncate font-semibold">{d.title}</p><p className="text-xs text-muted">{fmtDate(d.createdAt)} · {fmtSize(d.size)}</p></div>
                  <CategoryChip category={d.category} /><Stamp status={d.status} />
                </Link></li>
              ))}
            </ul>
          )}
        </section>
        <section className="space-y-6">
          <div className="card p-4"><h2 className="mb-3 font-bold">By status</h2><BarList data={stats.byStatus} order={['draft', 'in_review', 'approved', 'rejected']} colors={{ draft: 'bg-stamp-grey', in_review: 'bg-stamp-amber', approved: 'bg-stamp-green', rejected: 'bg-stamp-red' }} /></div>
          <div className="card p-4"><h2 className="mb-3 font-bold">By category</h2><BarList data={stats.byCategory} order={CATEGORIES} /></div>
        </section>
      </div>
    </div>
  );
}
