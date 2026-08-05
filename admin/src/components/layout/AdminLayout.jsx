import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import { getUser } from '../../lib/auth.js';

const PAGE_TITLES = {
  '/admin/dashboard': 'Executive Overview',
  '/admin/leads': 'New Leads Pipeline',
  '/admin/invoices': 'Invoice & Payment Tracker',
  '/admin/marketing': 'Email & Marketing Automation',
  '/admin/users': 'User Management',
};

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const user = getUser();

  const title = PAGE_TITLES[location.pathname] || 'Admin';

  return (
    <div className="flex min-h-screen bg-champagne-100">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
      <div className="flex min-h-screen flex-1 flex-col">
        <Topbar title={title} user={user} />
        <main className="flex-1 px-8 py-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
