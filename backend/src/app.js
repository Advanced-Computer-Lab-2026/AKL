/**
 * @file app.js
 * @description Express application configuration, including middleware setup and routing.
 */

const express = require('express');
const cors = require('cors');
const env = require('./config/env');

const app = express();

// Only trust X-Forwarded-For from a proxy on this machine (the Vite dev proxy or a
// same-host reverse proxy), so clients can't spoof their IP to dodge rate limits.
app.set('trust proxy', 'loopback');

// Middleware to enable Cross-Origin Resource Sharing (CORS) for the frontend only
app.use(cors({ origin: env.clientOrigin }));

// Stripe verifies the exact signed bytes before JSON parsing.
app.post('/api/extra-hours/webhook', express.raw({type:'application/json',limit:'256kb'}), require('./utils/asyncHandler')(async (req,res) => {
  await require('./services/extraHoursGateway.service').webhook(req.body,req.get('stripe-signature'));
  res.json({success:true,data:{received:true}});
}));
// Middleware to parse JSON request bodies
app.use(express.json());

// Mount API routes
app.use('/api', require('./routes'));
app.use(require('./middleware/error.middleware'));

module.exports = app;
