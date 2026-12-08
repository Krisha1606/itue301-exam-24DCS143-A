import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../utils/api';

export default function LoginPage() {
  const { customer, token, role, authNotice, login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const displayNotice = location.state?.notice || authNotice || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: {
          email: email.trim(),
          password,
        },
      });

      const userRole = data?.role || data?.customer?.role;
      if (!data?.token || !data?.customer || !userRole) {
        setError('Login succeeded, but the response was missing session data.');
        return;
      }

      login({
        customer: data.customer,
        token: data.token,
        role: userRole,
      });

      setPassword('');
      navigate(userRole === 'agent' ? '/agent' : '/my-parcels', {
        replace: true,
      });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="page-container">
      <div className="page-header">
        <span className="page-eyebrow">Courier Dispatch Portal</span>
        <h1>Sign in to SwiftParcel</h1>
        <p className="page-subtitle">
          Book express or standard deliveries, track real-time parcel status,
          and manage hub dispatches.
        </p>
      </div>

      <div className="login-layout">
        <div className="card">
          <div className="card-header-inline">
            <h2>Account Sign In</h2>
            <span className="estimate-badge">Member Access</span>
          </div>
          <p className="muted-text" style={{ marginBottom: '18px' }}>
            Enter your registered email and password to access your shipments.
          </p>

          {displayNotice && !error && (
            <p className="notice notice-warning" role="status" style={{ marginBottom: '16px' }}>
              {displayNotice}
            </p>
          )}

          <form onSubmit={handleSubmit} className="form-stack">
            <div className="form-group">
              <label htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <aside className="charcoal-panel">
          <div>
            <span className="panel-kicker">SwiftParcel Network</span>
            <h2>Fast Hub-to-Door Dispatch</h2>
            <p className="muted-text">
              Ship from verified regional hubs with instant tracking numbers and
              clear delivery milestones from booking to doorstep.
            </p>
          </div>

          <div className="dispatch-graphic" aria-hidden="true">
            <div className="truck-illustration-wrap">
              <svg
                width="260"
                height="96"
                viewBox="0 0 260 96"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Ground road line */}
                <line
                  x1="8"
                  y1="82"
                  x2="252"
                  y2="82"
                  stroke="#3F4552"
                  strokeWidth="2"
                  strokeDasharray="6 5"
                />
                {/* Stacked parcels beside truck */}
                <rect
                  x="16"
                  y="52"
                  width="26"
                  height="26"
                  rx="4"
                  fill="#D89B56"
                  stroke="#8F5C26"
                  strokeWidth="1.5"
                />
                <rect x="26" y="52" width="6" height="26" fill="#FCE7D6" fillOpacity="0.45" />
                <rect
                  x="30"
                  y="32"
                  width="22"
                  height="22"
                  rx="4"
                  fill="#E4AC6B"
                  stroke="#8F5C26"
                  strokeWidth="1.5"
                />
                <rect x="38" y="32" width="6" height="22" fill="#FCE7D6" fillOpacity="0.45" />
                {/* Delivery truck cargo box */}
                <rect
                  x="70"
                  y="20"
                  width="106"
                  height="52"
                  rx="7"
                  fill="#F47A20"
                />
                <rect
                  x="80"
                  y="30"
                  width="46"
                  height="10"
                  rx="3"
                  fill="#FFFFFF"
                  fillOpacity="0.25"
                />
                <rect
                  x="80"
                  y="45"
                  width="28"
                  height="6"
                  rx="2"
                  fill="#FFFFFF"
                  fillOpacity="0.2"
                />
                {/* Truck cab */}
                <path
                  d="M176 34H212C219 34 225 38 228 45L236 58V72H176V34Z"
                  fill="#F7F7F5"
                />
                <path
                  d="M184 40H209C214 40 218 43 221 48L225 55H184V40Z"
                  fill="#142A45"
                />
                {/* Headlight */}
                <rect x="232" y="61" width="5" height="6" rx="2" fill="#F47A20" />
                {/* Chassis & Wheels */}
                <rect x="66" y="70" width="172" height="5" rx="2.5" fill="#17191D" />
                <circle cx="102" cy="77" r="10" fill="#17191D" stroke="#E8E9EB" strokeWidth="3" />
                <circle cx="102" cy="77" r="3" fill="#F47A20" />
                <circle cx="208" cy="77" r="10" fill="#17191D" stroke="#E8E9EB" strokeWidth="3" />
                <circle cx="208" cy="77" r="3" fill="#F47A20" />
              </svg>
            </div>

            <div className="dispatch-route-bar">
              <div className="route-stop">
                <span className="route-dot" />
                <span>Origin Hub</span>
              </div>
              <div className="route-line-horizontal" />
              <div className="route-stop">
                <span className="route-dot route-dot-navy" />
                <span>Doorstep Delivery</span>
              </div>
            </div>
          </div>

          <div>
            <div className="session-box-dark">
              <p>
                <strong>Status:</strong>{' '}
                {token ? 'Signed in' : 'Ready to sign in'}
              </p>
              <p>
                <strong>Account:</strong> {customer?.name || 'Guest'}
              </p>
              <p>
                <strong>Role:</strong> {role || 'None'}
              </p>
            </div>

            {token && (
              <>
                <div className="quick-links">
                  <Link to="/book" className="text-link-pill">
                    Book Parcel
                  </Link>
                  <Link to="/my-parcels" className="text-link-pill">
                    My Parcels
                  </Link>
                  {role === 'agent' && (
                    <Link to="/agent" className="text-link-pill">
                      Agent Panel
                    </Link>
                  )}
                </div>

                <div className="button-group">
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={logout}
                  >
                    Logout
                  </button>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
