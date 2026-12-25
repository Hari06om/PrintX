import { Navigate, Outlet } from 'react-router';
import { homeOf, useAuth } from '../../context/auth.js';

/** A wrong-role address goes to the user's own home. The server checks the role again. */
export function ProtectedRoute({ roles }) {
  const { user } = useAuth();
  if (!roles.includes(user.role)) return <Navigate to={homeOf(user)} replace />;
  return <Outlet />;
}

export function GuestRoute() {
  const { user } = useAuth();
  return user ? <Navigate to={homeOf(user)} replace /> : <Outlet />;
}

export function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={homeOf(user)} replace />;
}
