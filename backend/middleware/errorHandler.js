function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, _req, res, _next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON in request body.',
    });
  }

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((item) => item.message);
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.length > 0 ? errors : ['Invalid input data.'],
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid resource ID format.',
    });
  }

  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})[0];
    let message = 'A record with this value already exists.';
    if (duplicateField === 'email') {
      message = 'Email already registered.';
    } else if (duplicateField === 'trackingId') {
      message = 'A parcel with this tracking ID already exists.';
    }

    return res.status(409).json({
      success: false,
      message,
    });
  }

  if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message || 'Request failed.',
    });
  }

  console.error('Unhandled server error:', err.message);
  return res.status(500).json({
    success: false,
    message: 'Internal server error.',
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
