import { useEffect } from 'react';
import { Loader2, X, ChevronLeft, ChevronRight, FileText, FileImage, FileSpreadsheet } from 'lucide-react';

export const STATUS = {
  draft: { label: 'Draft', cls: 'border-stamp-grey text-stamp-grey' },
  in_review: { label: 'In review', cls: 'border-stamp-amber text-stamp-amber' },
  approved: { label: 'Approved', cls: 'border-stamp-green text-stamp-green' },
  rejected: { label: 'Rejected', cls: 'border-stamp-red text-stamp-red' },
};
export const CATEGORIES = ['invoice', 'contract', 'policy', 'form', 'report', 'other'];
export const ROLE_LABEL = { admin: 'Administrator', manager: 'Manager', employee: 'Employee' };

// Rubber-stamp status badge
export const Stamp = ({ status }) => {
  const s = STATUS[status] || STATUS.draft;
  return <span className={`stamp ${s.cls}`}>{s.label}</span>;
};

export const CategoryChip = ({ category }) => (
  <span className="rounded bg-brand-soft px-2 py-0.5 text-xs font-medium capitalize text-brand-dark">{category}</span>
);

export const FileIcon = ({ mime = '', className = 'h-5 w-5' }) =>
  mime.startsWith('image/') ? <FileImage className={className} /> : mime.includes('csv') ? <FileSpreadsheet className={className} /> : <FileText className={className} />;

export const Spinner = ({ label = 'Loading…' }) => (
  <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted" role="status"><Loader2 className="h-4 w-4 animate-spin" />{label}</div>
);

export const Empty = ({ icon: Icon, title, children }) => (
  <div className="card flex flex-col items-center px-6 py-14 text-center">
    {Icon && <Icon className="mb-3 h-9 w-9 text-muted" />}
    <h3 className="text-lg font-bold">{title}</h3>
    <div className="mt-1 max-w-sm text-sm text-muted">{children}</div>
  </div>
);

export const ErrorBox = ({ message, onRetry }) => (
  <div className="card border-stamp-red/30 p-6 text-center text-sm">
    <p className="font-semibold text-stamp-red">{message}</p>
    {onRetry && <button className="btn-ghost btn-sm mt-3" onClick={onRetry}>Try again</button>}
  </div>
);

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()} className={`max-h-[92vh] w-full overflow-y-auto rounded-t-xl bg-white p-5 shadow-2xl sm:rounded-xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-paper"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Pagination = ({ page, pages, onChange }) =>
  pages > 1 && (
    <div className="mt-5 flex items-center justify-center gap-3 text-sm">
      <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft className="h-4 w-4" />Prev</button>
      <span className="text-muted">Page {page} of {pages}</span>
      <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next<ChevronRight className="h-4 w-4" /></button>
    </div>
  );

// Simple horizontal bar list used on dashboards
export const BarList = ({ data, order, colors = {} }) => {
  const keys = order || Object.keys(data);
  const max = Math.max(1, ...keys.map((k) => data[k] || 0));
  return (
    <ul className="space-y-2.5">
      {keys.map((k) => (
        <li key={k} className="text-sm">
          <div className="mb-1 flex justify-between"><span className="capitalize">{k.replace('_', ' ')}</span><span className="font-semibold">{data[k] || 0}</span></div>
          <div className="h-2 rounded-full bg-paper"><div className={`h-2 rounded-full ${colors[k] || 'bg-brand'}`} style={{ width: `${((data[k] || 0) / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
};
