import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import { getUser } from '../../lib/auth.js';
import { fetchLeads, fetchInvoices } from '../../lib/api.js';

const PAGE_TITLES = {
  '/admin/dashboard': 'Executive Overview',
  '/admin/leads': 'New Leads Pipeline',
  '/admin/invoices': 'Invoice & Payment Tracker',
  '/admin/marketing': 'Email & Marketing Automation',
  '/admin/users': 'User Management',
};

const BADGE_POLL_INTERVAL_MS = 60000;

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [badges, setBadges] = useState({});
  const location = useLocation();
  const user = getUser();

  const title = PAGE_TITLES[location.pathname] || 'Admin';

  useEffect(() => {
    let cancelled = false;

    function loadBadges() {
      Promise.all([fetchLeads(), fetchInvoices()])
        .then(([leads, invoices]) => {
          if (cancelled) return;
          const newLeads = leads.filter((l) => !l.isArchived && l.status === 'new_lead').length;
          const invoicesNeedingAttention = invoices.filter((inv) => inv.balanceDue > 0).length;
          setBadges({
            '/admin/leads': newLeads,
            '/admin/invoices': invoicesNeedingAttention,
          });
        })
        // Sidebar badges are a nice-to-have - a fetch failure here shouldn't
        // surface an error to the user, the page itself already handles that.
        .catch(() => {});
    }

    loadBadges();
    const interval = setInterval(loadBadges, BADGE_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen bg-champagne-100">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} badges={badges} />
      <div className="flex min-h-screen flex-1 flex-col">
        <Topbar title={title} user={user} />
        <main className="flex-1 px-8 py-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
