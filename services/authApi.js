// services/authApi.js
const BACKEND_URL = 'https://rideride-backend.onrender.com';

export async function requestOtp(phoneNumber) {
  const res = await fetch(`${BACKEND_URL}/auth/request-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phoneNumber }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to send code');
  }
  return res.json();
}

export async function verifyOtp(phoneNumber, code) {
  const res = await fetch(`${BACKEND_URL}/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phoneNumber, code }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || 'Verification failed');
  }
  return body; // { driver, accessToken, refreshToken, expiresIn }
}

export async function refreshAccessToken(refreshToken) {
  const res = await fetch(`${BACKEND_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) return null;
  return res.json(); // { accessToken, expiresIn }
}

export async function logout(refreshToken) {
  try {
    await fetch(`${BACKEND_URL}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
  } catch (err) {
    // Logging out locally still succeeds even if this call fails —
    // clearing the local token is what actually matters to the user.
  }
}