/**
 * @file index.js
 * @description Main router entry point for the backend application, defining top-level API routes.
 */

const router = require('express').Router();

/**
 * Health check endpoint to verify the server is running.
 *
 * @route GET /health
 * @returns {Object} JSON response indicating server health status.
 */
router.get('/health', (req, res) => res.json({ ok: true }));

module.exports = router;
