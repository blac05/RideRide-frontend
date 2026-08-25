// routes/telemetry.js
const express = require('express');
const telemetryService = require('../services/telemetryService');

const router = express.Router();

// GET /driver/telemetry/ws-handshake
// Issues a short-lived ticket the client uses to upgrade to the WebSocket.
router.get('/ws-handshake', (req, res) => {
  const ticket = telemetryService.issueWsTicket(req.user.id);
  res.json(ticket);
});

module.exports = router;