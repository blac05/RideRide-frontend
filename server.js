// server.js
//
// Entry point. Run with: npm start (or npm run dev for auto-restart).
// This is the ONE file you run — everything else is imported into it.

require('dotenv').config();

const express = require('express');
const http = require('http');
const cors = require('cors');

const telemetryRoutes = require('./routes/telemetry');
const surgeRoutes = require('./routes/surge');
const walletRoutes = require('./routes/wallet');
const tripsRoutes = require('./routes/trips');
const safetyRoutes = require('./routes/safety');
const authRoutes = require('./routes/auth');
const { requireAuth } = require('./middleware/authMiddleware');
const { setupTelemetrySocket } = require('./sockets/telemetrySocket');
const { setupDispatchSocket } = require('./sockets/dispatchSocket');

const app = express();
app.use(cors());
app.use(express.json());

// Auth routes are the one thing that must stay unprotected — you can't
// require a token to get a token.
app.use('/auth', authRoutes);

// Everything below this needs a real, verified driver identity. requireAuth
// runs first, sets req.user.id from the JWT, then the route handles it —
// this is what replaces every `req.user?.id || 'mock-driver-id'` fallback.
app.use('/driver/telemetry', requireAuth, telemetryRoutes);
app.use('/surge', requireAuth, surgeRoutes);
app.use('/wallet', requireAuth, walletRoutes);
app.use('/safety', requireAuth, safetyRoutes);

// NOTE: /trips stays unauthenticated for now — POST /trips/request is
// called by a RIDER, not a driver, and this scaffold only built driver
// auth. Add a matching rider auth flow before this goes anywhere real;
// until then this is why the curl example in GUIDE.md works without a
// token.
app.use('/trips', tripsRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Express alone only handles REST. The WebSocket needs the raw http
// server, so we create that explicitly and hand it to socket.io.
const httpServer = http.createServer(app);
setupTelemetrySocket(httpServer);
setupDispatchSocket(httpServer);

const port = process.env.PORT || 3000;
httpServer.listen(port, () => {
  console.log(`Ride Ride API listening on :${port}`);
  console.log(`WebSocket namespaces ready at ws://localhost:${port}/telemetry and /dispatch`);
});