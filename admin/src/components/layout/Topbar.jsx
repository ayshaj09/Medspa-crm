import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, ChevronDown } from 'lucide-react';
import { clearSession } from '../../lib/auth.js';

function initials(name = '') {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function Topbar({ title, user }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  function handleLogout() {
    clearSession();
    navigate('/admin/login');
  }

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-champagne-300/60 bg-champagne-100/80 px-8 py-5 backdrop-blur-sm">
      <h1 className="font-serif text-2xl font-semibold text-ink">{title}</h1>

      <div className="relative">
        <button
          onClick={() => setMenuOpen((v) => !v)}
          className="flex items-center gap-3 rounded-full border border-champagne-300/60 bg-white/70 py-1.5 pl-1.5 pr-3 transition hover:shadow-soft"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rosegold-500 text-xs font-semibold text-white">
            {initials(user?.name || 'A D')}
          </span>
          <span className="text-left">
            <span className="block text-sm font-medium text-ink leading-tight">{user?.name || 'Admin'}</span>
            <span className="block text-xs capitalize text-ink-400 leading-tight">{user?.role || '—'}</span>
          </span>
          <ChevronDown size={14} className="text-ink-400" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 z-40 mt-2 w-44 animate-fade-in rounded-xl border border-champagne-300/60 bg-white p-1.5 shadow-glass">
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-600 transition hover:bg-champagne-100"
            >
              <LogOut size={15} />
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
