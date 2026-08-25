// services/authService.js
//
// Phone + OTP login, matching the `drivers.phone_number` field already in
// schema.sql — no separate password to manage, which is the standard
// pattern for ride-share driver apps (drivers already have to verify
// phone ownership for platform trust reasons anyway).
//
// In-memory stores here stand in for:
//   - OTP codes -> Redis, with the TTL doing automatic cleanup
//   - drivers -> the `drivers` Postgres table
// Swap those in without touching the JWT logic below, which stays the same
// regardless of where the underlying data lives.

const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-replace-in-.env';
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL = '30d';
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_LENGTH = 6;

const otpStore = new Map(); // phoneNumber -> { code, expiresAt, attempts }
const driversByPhone = new Map(); // phoneNumber -> { id, phoneNumber, fullName, createdAt }
const refreshTokenStore = new Map(); // refreshToken -> driverId, for revocation support

function generateOtp() {
  // 6-digit numeric code — easy to read/type over SMS, standard for this use case
  const max = 10 ** OTP_LENGTH;
  return String(crypto.randomInt(0, max)).padStart(OTP_LENGTH, '0');
}

function requestOtp(phoneNumber) {
  const code = generateOtp();
  otpStore.set(phoneNumber, {
    code,
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
  });

  // Swap this for a real SMS provider (Twilio, Africa's Talking, etc).
  // Logging it here so you can actually test the flow without SMS wired up yet.
  console.log(`[authService] OTP for ${phoneNumber}: ${code} (expires in 5 min)`);

  return { sent: true };
}

function verifyOtp(phoneNumber, code) {
  const entry = otpStore.get(phoneNumber);

  if (!entry) return { success: false, error: 'no_otp_requested' };
  if (Date.now() > entry.expiresAt) {
    otpStore.delete(phoneNumber);
    return { success: false, error: 'otp_expired' };
  }

  entry.attempts += 1;
  if (entry.attempts > 5) {
    otpStore.delete(phoneNumber);
    return { success: false, error: 'too_many_attempts' };
  }

  if (entry.code !== code) {
    return { success: false, error: 'incorrect_code' };
  }

  otpStore.delete(phoneNumber); // single-use

  const driver = findOrCreateDriver(phoneNumber);
  const tokens = issueTokens(driver.id);

  return { success: true, driver, ...tokens };
}

function findOrCreateDriver(phoneNumber) {
  let driver = driversByPhone.get(phoneNumber);
  if (!driver) {
    driver = {
      id: crypto.randomUUID(),
      phoneNumber,
      fullName: null, // collected in a profile-completion step, not blocking login
      createdAt: new Date().toISOString(),
    };
    driversByPhone.set(phoneNumber, driver);
  }
  return driver;
}

function issueTokens(driverId) {
  const accessToken = jwt.sign({ sub: driverId }, JWT_SECRET, { expiresIn: ACCESS_TOKEN_TTL });
  const refreshToken = crypto.randomUUID();

  refreshTokenStore.set(refreshToken, driverId);

  return { accessToken, refreshToken, expiresIn: ACCESS_TOKEN_TTL };
}

function refreshAccessToken(refreshToken) {
  const driverId = refreshTokenStore.get(refreshToken);
  if (!driverId) return null;

  const accessToken = jwt.sign({ sub: driverId }, JWT_SECRET, { expiresIn: ACCESS_TOKEN_TTL });
  return { accessToken, expiresIn: ACCESS_TOKEN_TTL };
}

function revokeRefreshToken(refreshToken) {
  refreshTokenStore.delete(refreshToken);
}

function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    return payload.sub; // driverId
  } catch (err) {
    return null;
  }
}

module.exports = {
  requestOtp,
  verifyOtp,
  refreshAccessToken,
  revokeRefreshToken,
  verifyAccessToken,
};