import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import LeadsPage from './pages/LeadsPage.jsx';
import InvoicesPage from './pages/InvoicesPage.jsx';
import ServicesPage from './pages/ServicesPage.jsx';
import MarketingPage from './pages/MarketingPage.jsx';
import FrontDeskPortal from './pages/FrontDeskPortal.jsx';
import UsersPage from './pages/UsersPage.jsx';
import PractitionerDashboardPage from './pages/PractitionerDashboardPage.jsx';
import AdminLayout from './components/layout/AdminLayout.jsx';
import PractitionerLayout from './components/layout/PractitionerLayout.jsx';
import FrontDeskLayout from './components/layout/FrontDeskLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { getUser, getHomeRouteForRole } from './lib/auth.js';
import './index.css';

// Full admin dashboard (Leads, Invoices, Services, Marketing, Users) is
// owner/admin only. Receptionists get their own dedicated, restricted
// portal at /front-desk instead - see FrontDeskLayout.
const ADMIN_DASHBOARD_ROLES = ['owner', 'admin'];

function HomeRedirect() {
  return <Navigate to={getHomeRouteForRole(getUser()?.role)} replace />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/admin/login" element={<LoginPage />} />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowRoles={ADMIN_DASHBOARD_ROLES}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="front-desk" element={<FrontDeskPortal />} />
          <Route path="leads" element={<LeadsPage />} />
          <Route path="invoices" element={<InvoicesPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="marketing" element={<MarketingPage />} />
          <Route path="users" element={<UsersPage />} />
        </Route>

        <Route
          path="/practitioner"
          element={
            <ProtectedRoute allowRoles={['practitioner']}>
              <PractitionerLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<PractitionerDashboardPage />} />
        </Route>

        <Route
          path="/front-desk"
          element={
            <ProtectedRoute allowRoles={['receptionist']}>
              <FrontDeskLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<FrontDeskPortal />} />
        </Route>

        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<HomeRedirect />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
