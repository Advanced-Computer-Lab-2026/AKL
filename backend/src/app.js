/**
 * @file app.js
 * @description Express application configuration, including middleware setup and routing.
 */

const express = require('express');
const cors = require('cors');

const app = express();

// Middleware to enable Cross-Origin Resource Sharing (CORS)
app.use(cors());

// Middleware to parse JSON request bodies
app.use(express.json());

// Mount API routes
app.use('/api', require('./routes'));
app.use(require('./middleware/error.middleware'));

module.exports = app;
