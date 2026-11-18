/**
 * @file server.js
 * @description Server entry point that initializes the database connection and starts the Express application.
 */

const app = require('./app');
const connectDB = require('./config/db');
const env = require('./config/env');
const { seedAdelOdaData } = require('./scripts/seedAdelOda');

// Establish database connection, seed test dataset, then start the server
connectDB()
  .then(async () => {
    try {
      await seedAdelOdaData();
      console.log('Adel Oda test data verified / seeded successfully.');
    } catch (seedErr) {
      console.error('Failed to seed Adel Oda data:', seedErr);
    }
    app.listen(env.port, () => console.log(`API on :${env.port}`));
  })
  .catch((err) => { console.error(err); process.exit(1); });
