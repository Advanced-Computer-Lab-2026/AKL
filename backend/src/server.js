const app = require('./app');
const connectDB = require('./config/db');
const env = require('./config/env');

connectDB()
  .then(() => app.listen(env.port, () => console.log(`API on :${env.port}`)))
  .catch((err) => { console.error(err); process.exit(1); });
