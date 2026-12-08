import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { customer, token, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isAuthenticated = Boolean(token);
  const activeRole = (role || customer?.role || '').trim().toLowerCase();
  const homePath = !isAuthenticated
    ? '/'
    : activeRole === 'agent'
      ? '/agent'
      : '/my-parcels';

  function handleLogout() {
    logout();
    navigate('/');
  }

  function getLinkClass(path) {
    return location.pathname === path ? 'nav-link active' : 'nav-link';
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to={homePath} className="navbar-brand">
          <span className="brand-mark" aria-hidden="true">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
              <path d="m3.3 7 8.7 5 8.7-5" />
              <path d="M12 22V12" />
            </svg>
          </span>
          <span>SwiftParcel</span>
        </Link>

        <nav className="navbar-links" aria-label="Main navigation">
          {!isAuthenticated && (
            <Link to="/" className={getLinkClass('/')}>
              Login
            </Link>
          )}
          {isAuthenticated && activeRole === 'customer' && (
            <>
              <Link to="/book" className={getLinkClass('/book')}>
                Book Parcel
              </Link>
              <Link to="/my-parcels" className={getLinkClass('/my-parcels')}>
                My Parcels
              </Link>
            </>
          )}
          {isAuthenticated && activeRole === 'agent' && (
            <Link to="/agent" className={getLinkClass('/agent')}>
              Agent Panel
            </Link>
          )}
        </nav>

        {isAuthenticated && (
          <div className="navbar-session">
            <span className="session-badge">
              <span className="session-dot" aria-hidden="true" />
              {customer?.name || 'User'} ({activeRole || 'customer'})
            </span>
            <button
              type="button"
              className="navbar-logout"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
