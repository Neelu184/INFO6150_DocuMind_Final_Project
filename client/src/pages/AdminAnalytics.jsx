import { useEffect, useState } from 'react';
import { Activity as ActivityIcon, Database, FileText, MessageSquare, Users } from 'lucide-react';
import api, { errMsg, fmtDateTime, fmtSize } from '../api';
import { BarList, CATEGORIES, ErrorBox, Pagination, Spinner } from '../components/ui';

const FILTERS = [['', 'Everything'], ['auth', 'Sign-ins'], ['document', 'Documents'], ['user', 'User admin'], ['chat', 'AI questions']];

export default function AdminAnalytics() {
  const [stats, setStats] = useState(null);
  const [log, setLog] = useState(null);
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => { api.get('/admin/stats').then(({ data }) => setStats(data)).catch((e) => setError(errMsg(e))); }, []);
  useEffect(() => { setLog(null); api.get('/admin/activity', { params: { action: action || undefined, page } }).then(({ data }) => setLog(data)).catch((e) => setError(errMsg(e))); }, [action, page]);

  if (error) return <ErrorBox message={error} />;
  if (!stats) return <Spinner />;
  const maxDay = Math.max(1, ...stats.uploadsPerDay.map((d) => d.count));
  const tiles = [
    { label: 'Users', value: stats.totalUsers, icon: Users },
    { label: 'Documents', value: stats.totalDocuments, icon: FileText },
    { label: 'AI questions asked', value: stats.questionsAsked, icon: MessageSquare },
    { label: 'Storage used', value: fmtSize(stats.storageBytes), icon: Database },
  ];

  return (
    <div className="space-y-8">
      <div><h1 className="page-title">Analytics & audit log</h1><p className="mt-1 text-sm text-muted">System-wide usage and a trail of who did what.</p></div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{tiles.map((t) => <div key={t.label} className="card p-4"><t.icon className="mb-3 h-5 w-5 text-muted" /><p className="font-display text-3xl font-extrabold">{t.value}</p><p className="text-sm text-muted">{t.label}</p></div>)}</div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-4 font-bold">Uploads, last 14 days</h2>
          <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Bar chart of uploads per day">
            {stats.uploadsPerDay.map((d) => (
              <div key={d.date} className="group flex flex-1 flex-col items-center justify-end gap-1" title={`${d.date}: ${d.count}`}>
                <span className="text-[10px] font-semibold text-muted">{d.count || ''}</span>
                <div className="w-full rounded-t bg-brand" style={{ height: `${Math.max(d.count ? 6 : 2, (d.count / maxDay) * 100)}%`, opacity: d.count ? 1 : 0.15 }} />
                <span className="text-[10px] text-muted">{d.date.slice(8)}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="card p-5"><h2 className="mb-4 font-bold">Users by role</h2><BarList data={stats.users} order={['admin', 'manager', 'employee']} colors={{ admin: 'bg-navy', manager: 'bg-brand', employee: 'bg-hi' }} /></section>
        <section className="card p-5"><h2 className="mb-4 font-bold">Documents by status</h2><BarList data={stats.docsByStatus} order={['draft', 'in_review', 'approved', 'rejected']} colors={{ draft: 'bg-stamp-grey', in_review: 'bg-stamp-amber', approved: 'bg-stamp-green', rejected: 'bg-stamp-red' }} /></section>
        <section className="card p-5"><h2 className="mb-4 font-bold">Documents by category</h2><BarList data={stats.docsByCategory} order={CATEGORIES} /></section>
        <section className="card p-5"><h2 className="mb-4 font-bold">AI analysis outcomes</h2><BarList data={stats.aiStatus} order={['done', 'skipped', 'failed', 'pending']} colors={{ done: 'bg-stamp-green', skipped: 'bg-stamp-grey', failed: 'bg-stamp-red', pending: 'bg-stamp-amber' }} /></section>
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-bold"><ActivityIcon className="h-5 w-5" />Audit log</h2>
          <div className="flex flex-wrap gap-1.5">{FILTERS.map(([k, l]) => <button key={l} onClick={() => { setAction(k); setPage(1); }} className={`rounded-full px-3 py-1 text-xs font-semibold ${action === k ? 'bg-navy text-white' : 'bg-white text-muted ring-1 ring-line hover:text-navy'}`}>{l}</button>)}</div>
        </div>
        {!log ? <Spinner /> : (
          <>
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-line bg-paper text-xs text-muted"><tr><th className="px-4 py-2.5 font-medium">When</th><th className="px-4 py-2.5 font-medium">Who</th><th className="px-4 py-2.5 font-medium">Action</th><th className="px-4 py-2.5 font-medium">Target</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {log.items.map((a) => (
                    <tr key={a._id}><td className="whitespace-nowrap px-4 py-2.5 text-muted">{fmtDateTime(a.createdAt)}</td><td className="px-4 py-2.5">{a.user?.name || 'Deleted user'}</td><td className="px-4 py-2.5"><code className="rounded bg-paper px-1.5 py-0.5 text-xs">{a.action}</code></td><td className="max-w-xs truncate px-4 py-2.5 text-muted">{a.targetLabel || '—'}</td></tr>
                  ))}
                  {log.items.length === 0 && <tr><td colSpan="4" className="px-4 py-8 text-center text-muted">No activity recorded yet.</td></tr>}
                </tbody>
              </table>
            </div>
            <Pagination page={log.page} pages={log.pages} onChange={setPage} />
          </>
        )}
      </section>
    </div>
  );
}
