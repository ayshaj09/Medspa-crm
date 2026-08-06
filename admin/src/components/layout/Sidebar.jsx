import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Target,
  Receipt,
  Mail,
  Users,
  ChevronsLeft,
  ChevronsRight,
  Sparkles,
  Tag,
  ClipboardList,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/front-desk', label: 'Front Desk', icon: ClipboardList },
  { to: '/admin/leads', label: 'Leads Pipeline', icon: Target },
  { to: '/admin/invoices', label: 'Invoices', icon: Receipt },
  { to: '/admin/services', label: 'Services', icon: Tag },
  { to: '/admin/marketing', label: 'Marketing Hub', icon: Mail },
  { to: '/admin/users', label: 'User Management', icon: Users },
];

export default function Sidebar({ collapsed, onToggle, badges = {} }) {
  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-champagne-300/60 bg-white/60 backdrop-blur-sm transition-all duration-200 ${
        collapsed ? 'w-[76px]' : 'w-64'
      }`}
    >
      <div className="flex items-center gap-2 px-5 py-6">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rosegold-500 text-white">
          <Sparkles size={16} />
        </span>
        {!collapsed && <span className="font-serif text-xl font-semibold text-ink">Glow Medspa</span>}
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
          const count = badges[to] || 0;
          return (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-rosegold-100 text-rosegold-700'
                    : 'text-ink-600 hover:bg-champagne-200/70 hover:text-ink'
                }`
              }
            >
              <span className="relative shrink-0">
                <Icon size={18} />
                {count > 0 && collapsed && (
                  <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" />
                )}
              </span>
              {!collapsed && (
                <>
                  <span className="flex-1">{label}</span>
                  {count > 0 && (
                    <span className="flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white">
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <button
        onClick={onToggle}
        className="mx-3 mb-5 flex items-center justify-center gap-2 rounded-xl border border-champagne-300/60 py-2 text-ink-400 transition hover:bg-champagne-100 hover:text-ink"
      >
        {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
      </button>
    </aside>
  );
}
