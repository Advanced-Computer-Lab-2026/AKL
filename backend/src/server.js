/**
 * @file server.js
 * @description Server entry point that initializes the database connection and starts the Express application.
 */

const app = require('./app');
const connectDB = require('./config/db');
const env = require('./config/env');

// Establish database connection then start the server
connectDB()
  .then(() => app.listen(env.port, () => console.log(`API on :${env.port}`)))
  .catch((err) => { console.error(err); process.exit(1); });
