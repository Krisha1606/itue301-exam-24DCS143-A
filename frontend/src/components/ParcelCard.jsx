const STATUS_COLOR_MAP = {
  booked: 'blue',
  'in-transit': 'orange',
  'out-for-delivery': 'purple',
  delivered: 'green',
  cancelled: 'grey',
};

export default function ParcelCard({
  trackingId,
  originHub,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
}) {
  const statusColor = STATUS_COLOR_MAP[status] || 'grey';
  const isExpress = serviceType === 'express';
  const canCancel = status === 'booked';

  const originHubLabel =
    originHub && typeof originHub === 'object'
      ? `${originHub.name || ''}${originHub.city ? ` (${originHub.city})` : ''}`.trim()
      : typeof originHub === 'string'
        ? originHub
        : '';

  return (
    <article className="parcel-card">
      <div className="parcel-card-top">
        <div className="parcel-id-block">
          <span className="parcel-box-icon" aria-hidden="true">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M16.5 9.4 7.55 4.24" />
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <polyline points="3.29 7 12 12 20.71 7" />
              <line x1="12" y1="22" x2="12" y2="12" />
            </svg>
          </span>
          <div>
            <span className="parcel-label">Tracking ID</span>
            <h3 className="parcel-tracking-id">{trackingId}</h3>
          </div>
        </div>

        <div className="parcel-badges">
          {isExpress && <span className="express-tag">EXPRESS</span>}
          <span className={`status-badge status-${statusColor}`}>
            {status}
          </span>
        </div>
      </div>

      <div className="parcel-card-body">
        <div className="parcel-route-box">
          <div className="route-endpoint">
            <span className="parcel-label">Origin Hub</span>
            <div className="route-city">
              {originHubLabel || 'Assigned Hub'}
            </div>
          </div>
          <div className="route-connector" aria-hidden="true">
            <span className="route-connector-icon">
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
              </svg>
            </span>
          </div>
          <div className="route-endpoint route-endpoint-right">
            <span className="parcel-label">Destination City</span>
            <div className="route-city">{destinationCity}</div>
          </div>
        </div>

        <dl className="parcel-details">
          <div className="parcel-detail-item">
            <dt>Weight</dt>
            <dd>{weightKg} kg</dd>
          </div>
          <div className="parcel-detail-item">
            <dt>Service Type</dt>
            <dd className="capitalize">{serviceType}</dd>
          </div>
          <div className="parcel-detail-item">
            <dt>Charge</dt>
            <dd>₹{charge}</dd>
          </div>
        </dl>
      </div>

      {canCancel && (
        <div className="parcel-card-actions">
          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            onClick={() => onCancel && onCancel(trackingId)}
          >
            Cancel Parcel
          </button>
        </div>
      )}
    </article>
  );
}
