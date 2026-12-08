require('dotenv').config();
const cors = require('cors');
const express = require('express');
const mongoose = require('mongoose');

const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const requestLogger = require('./middleware/requestLogger');
require('./listeners/notificationListener');
const authRoutes = require('./routes/authRoutes');
const hubRoutes = require('./routes/hubRoutes');
const parcelRoutes = require('./routes/parcelRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// 1. Global request logger and CORS
app.use(requestLogger);
app.use(cors());

// 2. JSON body parser
app.use(express.json());

// 3. API routes
app.get('/api/v1/health', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/hubs', hubRoutes);
app.use('/api/v1/parcels', parcelRoutes);

// 4. JSON 404 handler for unknown routes
app.use(notFoundHandler);

// 5. Global error handler (registered last)
app.use(errorHandler);

async function startServer() {
  if (!process.env.MONGO_URI) {
    console.error('Startup failed: MONGO_URI is missing in backend/.env');
    process.exit(1);
  }

  if (!process.env.JWT_SECRET) {
    console.error('Startup failed: JWT_SECRET is missing in backend/.env');
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    app.listen(PORT, () => {
      console.log(`SwiftParcel API server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
