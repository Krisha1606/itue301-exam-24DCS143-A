import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../utils/api';

const STATUS_COLOR_MAP = {
  booked: 'blue',
  'in-transit': 'orange',
  'out-for-delivery': 'purple',
  delivered: 'green',
  cancelled: 'grey',
};

const NEXT_STATUS_MAP = {
  booked: { value: 'in-transit', label: 'Move to In Transit' },
  'in-transit': { value: 'out-for-delivery', label: 'Move to Out for Delivery' },
  'out-for-delivery': { value: 'delivered', label: 'Mark Delivered' },
};

function formatHub(originHub) {
  if (!originHub || typeof originHub !== 'object') {
    return 'Assigned Hub';
  }
  return `${originHub.name || ''}${originHub.city ? ` (${originHub.city})` : ''}`.trim();
}

function formatDate(dateValue) {
  if (!dateValue) return '—';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString();
}

export default function AgentPanel() {
  const { customer, token, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const routeNotice = location.state?.notice || '';
  const handled401Ref = useRef(false);

  const [parcels, setParcels] = useState([]);
  const [parcelsLoading, setParcelsLoading] = useState(true);
  const [parcelsError, setParcelsError] = useState('');
  const [updatingParcelId, setUpdatingParcelId] = useState(null);
  const [parcelFeedback, setParcelFeedback] = useState({ type: '', text: '' });
  const [parcelsTick, setParcelsTick] = useState(0);

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [hubsError, setHubsError] = useState('');
  const [updatingHubId, setUpdatingHubId] = useState(null);
  const [hubFeedback, setHubFeedback] = useState({ type: '', text: '' });
  const [hubsTick, setHubsTick] = useState(0);

  const handleUnauthorized = useCallback(() => {
    if (handled401Ref.current) {
      return;
    }
    handled401Ref.current = true;
    const message = 'Your session has expired. Please sign in again.';
    logout(message);
    navigate('/', { replace: true, state: { notice: message } });
  }, [logout, navigate]);

  useEffect(() => {
    if (!token) return;
    let isCancelled = false;
    const controller = new AbortController();

    async function fetchAllParcels() {
      try {
        const data = await apiRequest('/parcels', {
          token,
          signal: controller.signal,
        });
        if (isCancelled) return;
        setParcelsError('');
        setParcels(Array.isArray(data?.parcels) ? data.parcels : []);
      } catch (err) {
        if (isCancelled || err.name === 'AbortError') return;
        if (err.status === 401) {
          handleUnauthorized();
          return;
        }
        setParcelsError(
          err.message || 'Unable to load parcels. Please try again.'
        );
      } finally {
        if (!isCancelled) {
          setParcelsLoading(false);
        }
      }
    }

    fetchAllParcels();
    return () => {
      isCancelled = true;
      controller.abort();
    };
  }, [token, parcelsTick, handleUnauthorized]);

  useEffect(() => {
    let isCancelled = false;
    const controller = new AbortController();

    async function fetchAllHubs() {
      try {
        const data = await apiRequest('/hubs', { signal: controller.signal });
        if (isCancelled) return;
        setHubsError('');
        setHubs(Array.isArray(data?.hubs) ? data.hubs : []);
      } catch (err) {
        if (isCancelled || err.name === 'AbortError') return;
        setHubsError(err.message || 'Unable to load hubs. Please try again.');
      } finally {
        if (!isCancelled) {
          setHubsLoading(false);
        }
      }
    }

    fetchAllHubs();
    return () => {
      isCancelled = true;
      controller.abort();
    };
  }, [hubsTick]);

  function refreshParcels({ showLoading = true } = {}) {
    if (showLoading) {
      setParcelsLoading(true);
      setParcelsError('');
    }
    setParcelsTick((prev) => prev + 1);
  }

  function refreshHubs({ showLoading = true } = {}) {
    if (showLoading) {
      setHubsLoading(true);
      setHubsError('');
    }
    setHubsTick((prev) => prev + 1);
  }

  async function handleAdvanceStatus(parcel) {
    const nextStep = NEXT_STATUS_MAP[parcel.status];
    if (!nextStep || updatingParcelId) {
      return;
    }

    setUpdatingParcelId(parcel._id);
    setParcelFeedback({ type: '', text: '' });

    try {
      await apiRequest(`/parcels/${parcel._id}/status`, {
        method: 'PATCH',
        token,
        body: { status: nextStep.value },
      });

      refreshParcels({ showLoading: false });
      setParcelFeedback({
        type: 'success',
        text: `Parcel ${parcel.trackingId} updated to "${nextStep.value}".`,
      });
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
        return;
      }
      setParcelFeedback({
        type: 'error',
        text: err.message || 'Unable to update parcel status.',
      });
    } finally {
      setUpdatingParcelId(null);
    }
  }

  async function handleToggleHub(hub) {
    if (updatingHubId) {
      return;
    }

    setUpdatingHubId(hub._id);
    setHubFeedback({ type: '', text: '' });

    try {
      const data = await apiRequest(`/hubs/${hub._id}`, {
        method: 'PATCH',
        token,
      });

      const updatedHub = data?.hub;
      refreshHubs({ showLoading: false });
      setHubFeedback({
        type: 'success',
        text: `${hub.name} is now ${
          updatedHub?.isOperational ? 'Operational' : 'Inactive'
        }.`,
      });
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
        return;
      }
      setHubFeedback({
        type: 'error',
        text: err.message || 'Unable to update hub status.',
      });
    } finally {
      setUpdatingHubId(null);
    }
  }

  return (
    <section className="page-container">
      <div className="page-header">
        <span className="page-eyebrow">Operations Console</span>
        <h1>Agent Operations Panel</h1>
        <p className="page-subtitle">
          Advance active parcels through delivery milestones and manage courier
          hub availability.
        </p>
      </div>

      {routeNotice && (
        <p
          className="notice notice-info"
          role="status"
          style={{ marginBottom: '16px' }}
        >
          {routeNotice}
        </p>
      )}

      <div className="agent-hero-banner">
        <div>
          <h2>Signed in as {customer?.name || 'Agent'}</h2>
          <p>
            Delivery progression follows one-step forward transitions: booked →
            in-transit → out-for-delivery → delivered.
          </p>
        </div>
        <span className="agent-role-chip">Role: {role}</span>
      </div>

      <div className="agent-dispatch-grid">
        <div className="card">
          <div className="card-header-inline">
            <h2>Parcel Dispatch Queue</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => refreshParcels()}
              disabled={parcelsLoading}
            >
              {parcelsLoading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>

          {parcelFeedback.text && (
            <p
              className={
                parcelFeedback.type === 'success'
                  ? 'notice notice-success'
                  : 'notice notice-error'
              }
              role={parcelFeedback.type === 'error' ? 'alert' : 'status'}
              style={{ marginBottom: '14px' }}
            >
              {parcelFeedback.text}
            </p>
          )}

          {parcelsLoading && (
            <div className="loading-state" role="status">
              <span className="spinner" aria-hidden="true" />
              <span>Loading parcels...</span>
            </div>
          )}

          {!parcelsLoading && parcelsError && (
            <div className="notice notice-error error-banner" role="alert">
              <span>{parcelsError}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => refreshParcels()}
              >
                Retry
              </button>
            </div>
          )}

          {!parcelsLoading && !parcelsError && parcels.length === 0 && (
            <div className="empty-state">
              <h2>No Parcels Found</h2>
              <p className="muted-text">
                There are currently no parcels stored in the database.
              </p>
            </div>
          )}

          {!parcelsLoading && !parcelsError && parcels.length > 0 && (
            <div className="agent-parcel-list">
              {parcels.map((parcel) => {
                const nextStep = NEXT_STATUS_MAP[parcel.status];
                const statusColor = STATUS_COLOR_MAP[parcel.status] || 'grey';
                const isUpdating = updatingParcelId === parcel._id;

                return (
                  <article key={parcel._id} className="agent-parcel-row">
                    <div className="agent-parcel-main">
                      <div className="agent-parcel-top">
                        <span className="parcel-tracking-id">
                          {parcel.trackingId}
                        </span>
                        <div className="parcel-badges">
                          {parcel.serviceType === 'express' && (
                            <span className="express-tag">EXPRESS</span>
                          )}
                          <span className={`status-badge status-${statusColor}`}>
                            {parcel.status}
                          </span>
                        </div>
                      </div>

                      <div className="agent-parcel-meta">
                        <span>
                          <strong>Route:</strong> {formatHub(parcel.originHubId)} →{' '}
                          {parcel.destinationCity}
                        </span>
                        <span>
                          <strong>Weight:</strong> {parcel.weightKg} kg
                        </span>
                        <span>
                          <strong>Service:</strong>{' '}
                          <span className="capitalize">{parcel.serviceType}</span>
                        </span>
                        {parcel.customerId?.name && (
                          <span>
                            <strong>Customer:</strong> {parcel.customerId.name}
                          </span>
                        )}
                        <span>
                          <strong>Booked:</strong> {formatDate(parcel.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="agent-parcel-actions">
                      {nextStep ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleAdvanceStatus(parcel)}
                          disabled={Boolean(updatingParcelId)}
                        >
                          {isUpdating ? 'Updating...' : nextStep.label}
                        </button>
                      ) : (
                        <span className="muted-text">No further action</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <aside className="card">
          <div className="card-header-inline">
            <h2>Hub Availability</h2>
            <span className="estimate-badge">{hubs.length} Hubs</span>
          </div>

          {hubFeedback.text && (
            <p
              className={
                hubFeedback.type === 'success'
                  ? 'notice notice-success'
                  : 'notice notice-error'
              }
              role={hubFeedback.type === 'error' ? 'alert' : 'status'}
              style={{ marginBottom: '14px' }}
            >
              {hubFeedback.text}
            </p>
          )}

          {hubsLoading && (
            <div className="loading-state" role="status">
              <span className="spinner" aria-hidden="true" />
              <span>Loading hubs...</span>
            </div>
          )}

          {!hubsLoading && hubsError && (
            <div className="notice notice-error error-banner" role="alert">
              <span>{hubsError}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => refreshHubs()}
              >
                Retry
              </button>
            </div>
          )}

          {!hubsLoading && !hubsError && hubs.length === 0 && (
            <p className="muted-text">No courier hubs found.</p>
          )}

          {!hubsLoading && !hubsError && hubs.length > 0 && (
            <div className="agent-hub-list">
              {hubs.map((hub) => {
                const isUpdating = updatingHubId === hub._id;
                return (
                  <div key={hub._id} className="agent-hub-item">
                    <div>
                      <div className="agent-hub-title">
                        <strong>{hub.name}</strong>
                        <span
                          className={`hub-status-chip ${
                            hub.isOperational
                              ? 'hub-status-active'
                              : 'hub-status-inactive'
                          }`}
                        >
                          {hub.isOperational ? 'Operational' : 'Inactive'}
                        </span>
                      </div>
                      <span className="field-hint">
                        {hub.city} — {hub.pincode}
                      </span>
                    </div>

                    <button
                      type="button"
                      className={
                        hub.isOperational
                          ? 'btn btn-outline-danger btn-sm'
                          : 'btn btn-navy btn-sm'
                      }
                      onClick={() => handleToggleHub(hub)}
                      disabled={Boolean(updatingHubId)}
                    >
                      {isUpdating
                        ? 'Saving...'
                        : hub.isOperational
                          ? 'Set Inactive'
                          : 'Activate'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
