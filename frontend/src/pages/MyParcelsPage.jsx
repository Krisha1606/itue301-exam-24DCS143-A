import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ParcelCard from '../components/ParcelCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../utils/api';

const STATUS_OPTIONS = [
  { label: 'All', value: 'all' },
  { label: 'booked', value: 'booked' },
  { label: 'in-transit', value: 'in-transit' },
  { label: 'out-for-delivery', value: 'out-for-delivery' },
  { label: 'delivered', value: 'delivered' },
  { label: 'cancelled', value: 'cancelled' },
];

function extractParcelList(data) {
  if (Array.isArray(data)) {
    return data;
  }
  if (Array.isArray(data?.parcels)) {
    return data.parcels;
  }
  if (Array.isArray(data?.data)) {
    return data.data;
  }
  return null;
}

function extractSingleParcel(data) {
  if (data?.parcel && typeof data.parcel === 'object') {
    return data.parcel;
  }
  if (data?.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
    return data.data;
  }
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return data;
  }
  return null;
}

export default function MyParcelsPage() {
  const { customer, token, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const routeNotice = location.state?.notice || '';

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(() =>
    Boolean(token && (!role || role === 'customer'))
  );
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [cancelError, setCancelError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!token) {
      return;
    }

    if (role && role !== 'customer') {
      navigate('/agent', {
        replace: true,
        state: { notice: 'This page is available to customer accounts.' },
      });
      return;
    }

    let isCancelled = false;
    const controller = new AbortController();

    async function fetchMyParcels() {
      setLoading(true);
      setError('');

      try {
        const data = await apiRequest('/parcels/my', {
          token,
          signal: controller.signal,
        });

        if (isCancelled) return;

        const parcelList = extractParcelList(data);
        if (!parcelList) {
          throw new Error('Unexpected parcel list format');
        }

        setParcels(parcelList);
      } catch (err) {
        if (isCancelled || err.name === 'AbortError') {
          return;
        }

        if (err.status === 401) {
          console.warn('MyParcels request returned 401; clearing session.');
          const message = 'Your session has expired. Please sign in again.';
          logout(message);
          navigate('/', { replace: true, state: { notice: message } });
          return;
        }

        if (err.status === 403) {
          console.warn('MyParcels access denied (403):', err.message);
          if (role === 'agent') {
            navigate('/agent', {
              replace: true,
              state: { notice: 'This page is available to customer accounts.' },
            });
            return;
          }
          setError('This page is available to customer accounts.');
          return;
        }

        console.error(
          'Failed to load parcels:',
          err.status || 'network-error',
          err.message
        );
        setError('Unable to load your parcels. Please try again.');
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    fetchMyParcels();

    return () => {
      isCancelled = true;
      controller.abort();
    };
  }, [token, role, retryCount, logout, navigate]);

  async function handleCancel(parcel) {
    const parcelId = parcel._id || parcel.id;
    if (!parcelId) {
      setCancelError(
        'Unable to cancel this parcel because its shipment identifier is missing.'
      );
      return;
    }

    setCancelError('');

    try {
      const data = await apiRequest(`/parcels/${parcelId}/cancel`, {
        method: 'PATCH',
        token,
      });

      const updatedParcel = extractSingleParcel(data);

      setParcels((prevParcels) =>
        prevParcels.map((item) => {
          const itemId = item._id || item.id;
          if (itemId === parcelId) {
            return updatedParcel ? { ...item, ...updatedParcel } : item;
          }
          return item;
        })
      );
    } catch (err) {
      if (err.status === 401) {
        const message = 'Your session has expired. Please sign in again.';
        logout(message);
        navigate('/', { replace: true, state: { notice: message } });
        return;
      }

      if (err.status === 403) {
        setCancelError('You do not have permission to cancel this parcel.');
        return;
      }

      setCancelError(
        err.message || 'Unable to cancel parcel. Please try again.'
      );
    }
  }

  const filteredParcels =
    statusFilter === 'all'
      ? parcels
      : parcels.filter((parcel) => parcel.status === statusFilter);

  // Summary counts derived from fetched parcels without extra API calls
  const activeCount = parcels.filter(
    (p) =>
      p.status === 'booked' ||
      p.status === 'in-transit' ||
      p.status === 'out-for-delivery'
  ).length;
  const deliveredCount = parcels.filter((p) => p.status === 'delivered').length;
  const cancelledCount = parcels.filter((p) => p.status === 'cancelled').length;

  return (
    <section className="page-container">
      <div className="page-header page-header-row">
        <div>
          <span className="page-eyebrow">Shipment Tracking</span>
          <h1>My Parcels</h1>
          <p className="page-subtitle">
            Active and past shipments for {customer?.name || 'your account'}.
          </p>
        </div>

        <div className="header-right-cluster">
          <div className="header-truck-badge" aria-hidden="true">
            <svg
              width="78"
              height="34"
              viewBox="0 0 78 34"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect x="2" y="13" width="12" height="12" rx="2" fill="#D89B56" />
              <rect x="6" y="13" width="3" height="12" fill="#FCE7D6" fillOpacity="0.6" />
              <rect x="18" y="4" width="34" height="20" rx="4" fill="#F47A20" />
              <path
                d="M52 10H64C67 10 69 12 71 15L74 19V24H52V10Z"
                fill="#142A45"
              />
              <rect x="55" y="13" width="10" height="5" rx="1" fill="#F7F7F5" />
              <circle cx="28" cy="26" r="4.5" fill="#17191D" stroke="#E8E9EB" strokeWidth="1.5" />
              <circle cx="64" cy="26" r="4.5" fill="#17191D" stroke="#E8E9EB" strokeWidth="1.5" />
            </svg>
          </div>
          <Link to="/book" className="btn btn-primary">
            + Book New Parcel
          </Link>
        </div>
      </div>

      {routeNotice && (
        <p className="notice notice-info" role="status">
          {routeNotice}
        </p>
      )}

      {!loading && !error && (
        <div className="summary-strip">
          <div className="summary-tile summary-tile-accent">
            <div>
              <span className="summary-tile-label">Total Shipments</span>
              <span className="summary-tile-value">{parcels.length}</span>
            </div>
            <span className="summary-tile-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                <path d="m3.3 7 8.7 5 8.7-5" />
                <path d="M12 22V12" />
              </svg>
            </span>
          </div>

          <div className="summary-tile">
            <div>
              <span className="summary-tile-label">In Progress</span>
              <span className="summary-tile-value">{activeCount}</span>
            </div>
            <span className="summary-tile-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                <path d="M15 18H9" />
                <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
                <circle cx="17" cy="18" r="2" />
                <circle cx="7" cy="18" r="2" />
              </svg>
            </span>
          </div>

          <div className="summary-tile summary-tile-delivered">
            <div>
              <span className="summary-tile-label">Delivered</span>
              <span className="summary-tile-value">{deliveredCount}</span>
            </div>
            <span className="summary-tile-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
          </div>

          <div className="summary-tile summary-tile-cancelled">
            <div>
              <span className="summary-tile-label">Cancelled</span>
              <span className="summary-tile-value">{cancelledCount}</span>
            </div>
            <span className="summary-tile-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <path d="m15 9-6 6" />
                <path d="m9 9 6 6" />
              </svg>
            </span>
          </div>
        </div>
      )}

      {!loading && !error && parcels.length > 0 && (
        <div className="filter-bar card">
          <div
            className="filter-tabs"
            role="tablist"
            aria-label="Filter parcels by status"
          >
            {STATUS_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={statusFilter === option.value}
                className={
                  statusFilter === option.value
                    ? 'filter-tab active'
                    : 'filter-tab'
                }
                onClick={() => setStatusFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <span className="muted-text">
            Showing {filteredParcels.length} of {parcels.length} parcels
          </span>
        </div>
      )}

      {cancelError && (
        <p className="notice notice-error" role="alert">
          {cancelError}
        </p>
      )}

      {loading && (
        <div className="card loading-state" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>Loading your parcels...</span>
        </div>
      )}

      {!loading && error && (
        <div className="notice notice-error error-banner" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setRetryCount((prev) => prev + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && parcels.length === 0 && (
        <div className="card empty-state">
          <div className="empty-state-icon" aria-hidden="true">
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
              <path d="m3.3 7 8.7 5 8.7-5" />
              <path d="M12 22V12" />
            </svg>
          </div>
          <h2>No Parcels Found</h2>
          <p className="muted-text">
            You do not have any parcels in your account yet.
          </p>
          <Link to="/book" className="btn btn-primary">
            Book Your First Parcel
          </Link>
        </div>
      )}

      {!loading && !error && parcels.length > 0 && filteredParcels.length === 0 && (
        <div className="card empty-state">
          <h2>No Matching Parcels</h2>
          <p className="muted-text">
            No parcels match the selected status filter ({statusFilter}).
          </p>
        </div>
      )}

      {!loading && !error && filteredParcels.length > 0 && (
        <div className="parcel-grid">
          {filteredParcels.map((parcel) => (
            <ParcelCard
              key={parcel._id || parcel.id || parcel.trackingId}
              trackingId={parcel.trackingId}
              originHub={parcel.originHubId}
              destinationCity={parcel.destinationCity}
              weightKg={parcel.weightKg}
              serviceType={parcel.serviceType}
              status={parcel.status}
              charge={parcel.charge}
              onCancel={() => handleCancel(parcel)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
