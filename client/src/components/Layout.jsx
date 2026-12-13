import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FileText, UploadCloud, Sparkles, ClipboardCheck, Users, BarChart3, UserCircle, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABEL } from './ui';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/documents', label: 'Documents', icon: FileText },
  { to: '/upload', label: 'Upload', icon: UploadCloud },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/review', label: 'Review queue', icon: ClipboardCheck, roles: ['manager', 'admin'] },
  { to: '/admin/users', label: 'Users', icon: Users, roles: ['admin'], group: 'Administration' },
  { to: '/admin/analytics', label: 'Analytics & audit', icon: BarChart3, roles: ['admin'] },
  { to: '/profile', label: 'Profile', icon: UserCircle, group: 'Account' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((n) => !n.roles || n.roles.includes(user.role));

  const nav = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label="Main">
      {items.map((n, i) => (
        <div key={n.to}>
          {n.group && items[i - 1]?.group !== n.group && <p className="px-3 pb-1 pt-4 text-xs font-medium text-white/45">{n.group}</p>}
          <NavLink to={n.to} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-white text-navy' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}>
            {({ isActive }) => (<><n.icon className="h-[18px] w-[18px]" /><span className="flex-1">{n.label}</span>{isActive && <span className="h-2 w-2 rounded-full bg-hi" />}</>)}
          </NavLink>
        </div>
      ))}
    </nav>
  );

  const brand = (
    <div className="flex items-center gap-2.5 px-5 py-5">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#fff" /><path d="M9 7h10l5 5v13H9z" fill="#0e1b2c" /><rect x="12" y="16" width="9" height="3" fill="#ffe14d" /></svg>
      <span className="font-display text-xl font-extrabold text-white">DocuMind</span>
    </div>
  );

  const userChip = (
    <div className="border-t border-white/10 p-3">
      <div className="flex items-center gap-3 rounded-md px-2 py-2">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-hi font-display font-bold text-navy">{user.name[0]?.toUpperCase()}</div>
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{user.name}</p><p className="text-xs text-white/55">{ROLE_LABEL[user.role]}</p></div>
        <button onClick={async () => { await logout(); navigate('/login'); }} aria-label="Sign out" title="Sign out" className="rounded p-2 text-white/70 hover:bg-white/10 hover:text-white"><LogOut className="h-4 w-4" /></button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-navy lg:flex">{brand}{nav}{userChip}</aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-navy px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2"><svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#fff" /><path d="M9 7h10l5 5v13H9z" fill="#0e1b2c" /><rect x="12" y="16" width="9" height="3" fill="#ffe14d" /></svg><span className="font-display text-lg font-extrabold text-white">DocuMind</span></div>
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded p-2 text-white"><Menu className="h-6 w-6" /></button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-navy/60" />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-navy" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 rounded p-1 text-white"><X className="h-5 w-5" /></button>
            {brand}{nav}{userChip}
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1"><div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8"><Outlet /></div></main>
    </div>
  );
}
