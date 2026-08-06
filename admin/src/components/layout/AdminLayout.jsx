import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import { getUser } from '../../lib/auth.js';
import { fetchLeads, fetchInvoices } from '../../lib/api.js';

const PAGE_TITLES = {
  '/admin/dashboard': 'Executive Overview',
  '/admin/front-desk': 'Front Desk Portal',
  '/admin/leads': 'New Leads Pipeline',
  '/admin/invoices': 'Invoice & Payment Tracker',
  '/admin/marketing': 'Email & Marketing Automation',
  '/admin/users': 'User Management',
};

const BADGE_POLL_INTERVAL_MS = 60000;
const BADGE_ROUTES = ['/admin/leads', '/admin/invoices'];
const DISMISSED_STORAGE_KEY = 'admin_badge_dismissed_counts';

function loadDismissed() {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [rawCounts, setRawCounts] = useState({});
  const [dismissed, setDismissed] = useState(loadDismissed);
  const location = useLocation();
  const user = getUser();

  const title = PAGE_TITLES[location.pathname] || 'Admin';

  useEffect(() => {
    let cancelled = false;

    function loadCounts() {
      Promise.all([fetchLeads(), fetchInvoices()])
        .then(([leads, invoices]) => {
          if (cancelled) return;
          const newLeads = leads.filter((l) => !l.isArchived && l.status === 'new_lead').length;
          const invoicesNeedingAttention = invoices.filter((inv) => inv.balanceDue > 0).length;
          setRawCounts({
            '/admin/leads': newLeads,
            '/admin/invoices': invoicesNeedingAttention,
          });
        })
        // Sidebar badges are a nice-to-have - a fetch failure here shouldn't
        // surface an error to the user, the page itself already handles that.
        .catch(() => {});
    }

    loadCounts();
    const interval = setInterval(loadCounts, BADGE_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [location.pathname]);

  // Opening a badge's tab dismisses its notification: whatever count is
  // showing right now gets marked "seen" and stays cleared (persisted
  // across reloads) until the count grows past what was already seen.
  useEffect(() => {
    if (!BADGE_ROUTES.includes(location.pathname)) return;
    const currentCount = rawCounts[location.pathname];
    if (currentCount === undefined) return;
    setDismissed((prev) => {
      if (prev[location.pathname] === currentCount) return prev;
      const next = { ...prev, [location.pathname]: currentCount };
      localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, [location.pathname, rawCounts]);

  const badges = useMemo(() => {
    const result = {};
    for (const route of BADGE_ROUTES) {
      if (route === location.pathname) {
        result[route] = 0;
        continue;
      }
      const raw = rawCounts[route] || 0;
      const seen = dismissed[route] || 0;
      result[route] = Math.max(0, raw - seen);
    }
    return result;
  }, [rawCounts, dismissed, location.pathname]);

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
