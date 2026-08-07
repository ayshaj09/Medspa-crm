import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB } from './config/db.js';
import publicRoutes from './routes/publicRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { UPLOADS_DIR } from './middleware/upload.js';
import { handleStripeWebhook } from './controllers/stripeWebhookController.js';
import { handleTrackOpen } from './controllers/trackingController.js';
import { startFollowUpCron } from './jobs/followUpCron.js';
import { startSequenceCron } from './jobs/sequenceCron.js';

const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
  })
);

// Must be registered before express.json() - Stripe signature verification
// needs the raw request body, not the parsed object.
app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), handleStripeWebhook);

app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Public (no auth) - loaded by recipients' email clients as an <img> tag,
// so it can't carry a Bearer token. trackingId itself is the unguessable secret.
app.get('/api/track/open/:trackingId', handleTrackOpen);

app.use('/api/public', publicRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[server] unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  startFollowUpCron();
  startSequenceCron();
  app.listen(PORT, () => {
    console.log(`[server] listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('[server] failed to start:', err);
  process.exit(1);
});
