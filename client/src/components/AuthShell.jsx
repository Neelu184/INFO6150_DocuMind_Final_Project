import { CheckCircle2 } from 'lucide-react';

const POINTS = ['Upload invoices, contracts and forms', 'AI pulls out the key fields and dates', 'Managers review and approve in one place'];

const Logo = ({ className }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true"><rect width="32" height="32" rx="7" fill="#fff" /><path d="M9 7h10l5 5v13H9z" fill="#0e1b2c" /><rect x="12" y="16" width="9" height="3" fill="#ffe14d" /></svg>
);

// Shared two-column layout for the Login and Register pages. The brand panel is hidden on small screens.
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-navy p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5"><Logo className="h-9 w-9" /><span className="font-display text-2xl font-extrabold">DocuMind</span></div>
        <div>
          <h2 className="font-display text-4xl font-extrabold leading-tight">Your documents, <span className="marker">read for you.</span></h2>
          <ul className="mt-8 space-y-3 text-white/80">
            {POINTS.map((p) => <li key={p} className="flex items-center gap-3"><CheckCircle2 className="h-5 w-5 text-hi" />{p}</li>)}
          </ul>
        </div>
        <p className="text-sm text-white/45">INFO 6150 Final Project</p>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-4 py-10 lg:min-h-0">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <div className="rounded-lg bg-navy p-1"><Logo className="h-7 w-7" /></div>
            <span className="font-display text-xl font-extrabold">DocuMind</span>
          </div>
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <p className="mt-6 text-center text-sm text-muted">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
