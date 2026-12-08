import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, requiredRole }) {
  const { token, role, authReady, authNotice } = useAuth();

  if (!authReady) {
    return (
      <div className="page-container">
        <div className="card loading-state" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>Restoring session…</span>
        </div>
      </div>
    );
  }

  if (!token) {
    return (
      <Navigate
        to="/"
        replace
        state={authNotice ? { notice: authNotice } : undefined}
      />
    );
  }

  if (requiredRole && role !== requiredRole) {
    if (role === 'agent') {
      return (
        <Navigate
          to="/agent"
          replace
          state={{ notice: 'This page is available to customer accounts.' }}
        />
      );
    }

    return (
      <Navigate
        to="/my-parcels"
        replace
        state={{ notice: 'Agent Panel is available to courier agent accounts.' }}
      />
    );
  }

  return children;
}
