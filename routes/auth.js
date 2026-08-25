// routes/auth.js
const express = require('express');
const authService = require('../services/authService');

const router = express.Router();

// POST /auth/request-otp
// Body: { phoneNumber }
router.post('/request-otp', (req, res) => {
  const { phoneNumber } = req.body;

  if (!phoneNumber || typeof phoneNumber !== 'string' || phoneNumber.length < 8) {
    return res.status(400).json({ error: 'A valid phoneNumber is required' });
  }

  authService.requestOtp(phoneNumber);
  res.json({ sent: true });
});

// POST /auth/verify-otp
// Body: { phoneNumber, code }
// Returns access + refresh tokens on success. Creates the driver record
// on first successful login — no separate "sign up" step needed.
router.post('/verify-otp', (req, res) => {
  const { phoneNumber, code } = req.body;

  if (!phoneNumber || !code) {
    return res.status(400).json({ error: 'phoneNumber and code are required' });
  }

  const result = authService.verifyOtp(phoneNumber, code);

  if (!result.success) {
    const statusByError = {
      no_otp_requested: 400,
      otp_expired: 410,
      too_many_attempts: 429,
      incorrect_code: 401,
    };
    return res.status(statusByError[result.error] || 400).json({ error: result.error });
  }

  res.json({
    driver: result.driver,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    expiresIn: result.expiresIn,
  });
});

// POST /auth/refresh
// Body: { refreshToken }
// Called when the access token expires (every 15 min) without forcing
// the driver to re-enter an OTP each time.
router.post('/refresh', (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(400).json({ error: 'refreshToken is required' });
  }

  const result = authService.refreshAccessToken(refreshToken);
  if (!result) {
    return res.status(401).json({ error: 'Invalid or revoked refresh token' });
  }

  res.json(result);
});

// POST /auth/logout
// Body: { refreshToken }
router.post('/logout', (req, res) => {
  const { refreshToken } = req.body;
  if (refreshToken) authService.revokeRefreshToken(refreshToken);
  res.json({ loggedOut: true });
});

module.exports = router;