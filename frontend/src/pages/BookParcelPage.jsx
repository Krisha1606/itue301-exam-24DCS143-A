import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../utils/api';

export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [hubsError, setHubsError] = useState('');

  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [serviceType, setServiceType] = useState('standard');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdTrackingId, setCreatedTrackingId] = useState('');

  useEffect(() => {
    let isCancelled = false;
    const controller = new AbortController();

    async function fetchHubs() {
      setHubsLoading(true);
      setHubsError('');

      try {
        const data = await apiRequest('/hubs', { signal: controller.signal });
        if (isCancelled) return;
        const hubList = Array.isArray(data) ? data : data?.hubs || [];
        setHubs(hubList);
      } catch (err) {
        if (isCancelled || err.name === 'AbortError') return;
        setHubsError('Unable to load origin hubs. Please try again.');
      } finally {
        if (!isCancelled) {
          setHubsLoading(false);
        }
      }
    }

    fetchHubs();

    return () => {
      isCancelled = true;
      controller.abort();
    };
  }, []);

  // Derive selected hub and estimated charge directly during render
  const selectedHub = hubs.find((hub) => hub._id === originHubId);
  const numericWeight = Number(weightKg);
  const hasValidWeight =
    weightKg !== '' && !Number.isNaN(numericWeight) && numericWeight > 0;
  const baseCharge = hasValidWeight ? 50 + 20 * numericWeight : 0;
  const estimatedCharge = hasValidWeight
    ? serviceType === 'express'
      ? Math.round(baseCharge * 1.5)
      : Math.round(baseCharge)
    : null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    if (
      !originHubId ||
      !destinationCity.trim() ||
      !hasValidWeight ||
      numericWeight < 0.1 ||
      numericWeight > 30
    ) {
      setError(
        'Please select an origin hub, enter a destination city, and provide a weight between 0.1 and 30 kg.'
      );
      return;
    }

    setSubmitting(true);
    setError('');
    setCreatedTrackingId('');

    try {
      // Do not send client-calculated charge as authoritative; the backend computes the real charge.
      const data = await apiRequest('/parcels', {
        method: 'POST',
        token,
        body: {
          originHubId,
          destinationCity: destinationCity.trim(),
          weightKg: numericWeight,
          serviceType,
        },
      });

      const createdParcel = data?.parcel || data?.data || data;
      const serverTrackingId = createdParcel?.trackingId || data?.trackingId;

      if (!serverTrackingId) {
        setError(
          'Booking request succeeded, but the server did not return a tracking ID.'
        );
        return;
      }

      setCreatedTrackingId(serverTrackingId);
      setOriginHubId('');
      setDestinationCity('');
      setWeightKg('');
      setServiceType('standard');
    } catch (err) {
      if (err.status === 401) {
        const message = 'Your session has expired. Please sign in again.';
        logout(message);
        navigate('/', { replace: true, state: { notice: message } });
        return;
      }

      setError(
        err.message || 'Unable to book parcel right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="page-container">
      <div className="page-header">
        <span className="page-eyebrow">New Shipment</span>
        <h1>Book a Parcel</h1>
        <p className="page-subtitle">
          Select an operational origin hub, specify parcel weight and delivery
          speed, and get your tracking number instantly.
        </p>
      </div>

      <div className="booking-layout">
        <div className="card">
          <div className="card-header-inline">
            <h2>Shipment Details</h2>
            <span className="muted-text">0.1 – 30 kg</span>
          </div>

          <form onSubmit={handleSubmit} className="form-stack">
            <div className="form-group">
              <label htmlFor="origin-hub">Origin Hub</label>
              <select
                id="origin-hub"
                value={originHubId}
                onChange={(e) => setOriginHubId(e.target.value)}
                disabled={hubsLoading}
                required
              >
                <option value="">
                  {hubsLoading ? 'Loading hubs...' : '-- Select Origin Hub --'}
                </option>
                {hubs.map((hub) => (
                  <option
                    key={hub._id}
                    value={hub._id}
                    disabled={!hub.isOperational}
                  >
                    {hub.name} ({hub.city})
                    {!hub.isOperational ? ' - Inactive' : ''}
                  </option>
                ))}
              </select>

              {selectedHub && (
                <div className="hub-selected-pill">
                  <span>
                    <strong>{selectedHub.name}</strong> — {selectedHub.city}
                    {selectedHub.pincode ? ` (${selectedHub.pincode})` : ''}
                  </span>
                  <span
                    className={`hub-status-chip ${
                      selectedHub.isOperational
                        ? 'hub-status-active'
                        : 'hub-status-inactive'
                    }`}
                  >
                    {selectedHub.isOperational ? 'Operational' : 'Inactive'}
                  </span>
                </div>
              )}

              {hubsError && <span className="field-hint">{hubsError}</span>}
              {!hubsLoading && !hubsError && hubs.length === 0 && (
                <span className="field-hint">
                  No hubs are currently available. Please check back later.
                </span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="destination-city">Destination City</label>
              <input
                id="destination-city"
                type="text"
                value={destinationCity}
                onChange={(e) => setDestinationCity(e.target.value)}
                placeholder="e.g., Surat"
                required
              />
            </div>

            <div className="form-row-two">
              <div className="form-group">
                <label htmlFor="weight-kg">Weight (kg)</label>
                <input
                  id="weight-kg"
                  type="number"
                  min="0.1"
                  max="30"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="e.g., 2.5"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="service-type">Service Type</label>
                <select
                  id="service-type"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                >
                  <option value="standard">Standard</option>
                  <option value="express">Express</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || hubsLoading}
            >
              {submitting ? 'Creating Shipment...' : 'Book Parcel'}
            </button>
          </form>

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}

          {createdTrackingId && (
            <div className="shipping-label" role="status">
              <div className="shipping-label-top">
                <span>SwiftParcel Waybill Confirmed</span>
                <span>Status: Booked</span>
              </div>
              <div className="shipping-label-body">
                <div>
                  <span className="parcel-label">Tracking Number</span>
                  <div className="shipping-label-code">
                    {createdTrackingId}
                  </div>
                </div>
                <div className="barcode-strip" aria-hidden="true" />
              </div>
            </div>
          )}
        </div>

        <aside className="card estimate-card">
          <div className="estimate-header">
            <h2>Estimated Charge</h2>
            <span className="estimate-badge">{serviceType}</span>
          </div>
          <div className="estimate-value">
            {estimatedCharge !== null ? `₹${estimatedCharge}` : '—'}
          </div>
          <p className="muted-text">
            {estimatedCharge !== null
              ? `Estimated total for ${numericWeight} kg via ${serviceType} delivery. Final shipping charge is confirmed at booking.`
              : 'Enter a parcel weight between 0.1 and 30 kg to preview your shipping cost.'}
          </p>

          <div className="pricing-rules">
            <h3>Delivery Options</h3>
            <div className="delivery-tier-list">
              <div
                className={
                  serviceType === 'standard'
                    ? 'delivery-tier-item active'
                    : 'delivery-tier-item'
                }
              >
                <div className="delivery-tier-title">
                  <span>Standard Delivery</span>
                  <span>Everyday Value</span>
                </div>
                <p className="delivery-tier-desc">
                  Reliable hub-to-door ground transport calculated by parcel
                  weight.
                </p>
              </div>

              <div
                className={
                  serviceType === 'express'
                    ? 'delivery-tier-item active'
                    : 'delivery-tier-item'
                }
              >
                <div className="delivery-tier-title">
                  <span>Express Delivery</span>
                  <span>Priority Dispatch</span>
                </div>
                <p className="delivery-tier-desc">
                  Faster priority routing and handling for time-sensitive
                  shipments.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
