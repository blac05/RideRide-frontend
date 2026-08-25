// routes/safety.js
const express = require('express');
const crashDetectionService = require('../services/crashDetectionService');
const notificationService = require('../services/notificationService');

const router = express.Router();

// POST /safety/crash-candidate
// Called by the app when the on-device rule-based filter trips. Runs the
// (lightweight, fast) server-side confirmation check on the buffered
// window. Does NOT alert anyone by itself — the app shows a cancellable
// countdown first, see /safety/sos-trigger below.
router.post('/crash-candidate', (req, res) => {
  const { accelSamples, gyroSamples, reason } = req.body;

  const driverId = req.user.id; // set by requireAuth middleware

  const result = crashDetectionService.classify({ driverId, accelSamples, gyroSamples });

  res.json({
    confirmed: result.confirmed,
    score: result.score,
    reason: reason || null,
  });
});

// POST /safety/sos-trigger
// Called either after the countdown completes uncancelled, or when the
// driver manually hits the SOS button (skipping crash-candidate entirely).
router.post('/sos-trigger', async (req, res) => {
  const { lat, lng, incidentType = 'crash_suspected' } = req.body;

  const driverId = req.user.id; // set by requireAuth middleware

  // In production: INSERT into safety_incidents (see schema.sql) here,
  // in the same transaction/flow as the alert dispatch, so there's always
  // a durable record even if the notification send fails downstream.
  const alertResult = await notificationService.sendEmergencyAlert({
    driverId,
    lat,
    lng,
    incidentType,
  });

  res.status(202).json({ triggered: true, ...alertResult });
});

module.exports = router;