const express = require('express');
const client = require('prom-client');
const { calculateRemainingStock } = require('./stock');

const app = express();
app.use(express.json());

// Q3(b): Prometheus default metrics registry
const register = new client.Registry();
if (process.env.NODE_ENV !== 'test') {
  client.collectDefaultMetrics({ register });
}

// Q1(a): Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Inventory API is running',
  });
});

// Q1(b): Stock calculation endpoint
app.post('/stock', (req, res) => {
  const { quantity, sold } = req.body || {};

  try {
    const remainingStock = calculateRemainingStock(quantity, sold);
    return res.status(200).json({
      quantity,
      sold,
      remainingStock,
    });
  } catch (err) {
    return res.status(400).json({
      error: err.message,
    });
  }
});

// Q3(b): Prometheus metrics endpoint
app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (err) {
    res.status(500).end(err.message);
  }
});

// Handle malformed JSON request bodies
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  return next(err);
});

module.exports = app;
