// services/apiClient.js
//
// Every authenticated call in the app should go through authFetch instead
// of raw fetch(). It attaches the Authorization header automatically and,
// if the access token has expired (401), tries exactly one silent refresh
// before giving up — so a 15-minute access token expiring mid-shift
// doesn't interrupt the driver, they just silently get a new one.
//
// If the refresh itself fails (refresh token expired/revoked — happens
// after 30 days, or if the driver logged out elsewhere), onSessionExpired
// fires so App.js can drop back to the login screen.

import { refreshAccessToken } from './authApi';
import { updateAccessToken, clearSession } from './authStorage';

const BACKEND_URL = 'http://localhost:3000';

let currentAccessToken = null;
let currentRefreshToken = null;
let onSessionExpired = () => {};

export function setTokens({ accessToken, refreshToken }) {
  if (accessToken) currentAccessToken = accessToken;
  if (refreshToken) currentRefreshToken = refreshToken;
}

export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

export function getAccessToken() {
  return currentAccessToken;
}

export async function authFetch(path, options = {}, _isRetry = false) {
  const url = path.startsWith('http') ? path : `${BACKEND_URL}${path}`;

  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${currentAccessToken}`,
    },
  });

  if (res.status === 401 && !_isRetry && currentRefreshToken) {
    const refreshed = await refreshAccessToken(currentRefreshToken);
    if (refreshed) {
      currentAccessToken = refreshed.accessToken;
      await updateAccessToken(refreshed.accessToken);
      return authFetch(path, options, true); // retry exactly once
    }

    // Refresh token itself is dead — nothing left to try, force re-login.
    await clearSession();
    onSessionExpired();
  }

  return res;
}