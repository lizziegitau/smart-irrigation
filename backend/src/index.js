require('dotenv').config(); // must be first, so process.env is filled before anything reads it

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const connectDB = require('./db');
const errorHandler = require('./middleware/errorHandler');
const readingsRouter = require('./routes/readings');
const settingsRouter = require('./routes/settings');
const pumpEventsRouter = require('./routes/pumpEvents');

const PORT = process.env.PORT || 4000;

const app = express();

// Middleware that runs on every request, before the routes
app.use(cors()); // allow the dashboard (port 5173) to call this API
app.use(express.json()); // parse JSON request bodies into req.body

// Health check: lets the dashboard (and us) see whether the API and database are up
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    uptimeSec: Math.round(process.uptime()),
  });
});

// Feature routers (their routes are added in #4, #5 and #8)
app.use('/api/readings', readingsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/pump-events', pumpEventsRouter);

// Catch-all: runs only if no route above matched the request
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler goes LAST so it receives errors from everything above
app.use(errorHandler);

// Connect to the database first, then start accepting requests
connectDB().then(() => {
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`Server running on http://127.0.0.1:${PORT}`);
  });
});