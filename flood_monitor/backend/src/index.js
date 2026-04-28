import 'dotenv/config';
import app from './app.js';
import { testConnection } from './config/db.js';

const PORT = parseInt(process.env.PORT || '5000');

const start = async () => {
  await testConnection();
  app.listen(PORT, () => {
    console.log(`[API] Server running on http://localhost:${PORT}`);
    console.log(`[API] Health check: http://localhost:${PORT}/health`);
  });
};

start().catch(err => {
  console.error('[Startup] Fatal error:', err.message);
  process.exit(1);
});