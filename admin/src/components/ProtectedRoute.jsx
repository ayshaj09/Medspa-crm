import { Navigate } from 'react-router-dom';
import { getToken, getUser, getHomeRouteForRole } from '../lib/auth.js';

export default function ProtectedRoute({ children, allowRoles }) {
  const token = getToken();
  if (!token) {
    return <Navigate to="/admin/login" replace />;
  }

  if (allowRoles) {
    const role = getUser()?.role;
    if (!allowRoles.includes(role)) {
      return <Navigate to={getHomeRouteForRole(role)} replace />;
    }
  }

  return children;
}
