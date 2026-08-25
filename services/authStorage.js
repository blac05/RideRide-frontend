// services/authStorage.js
//
// expo-secure-store uses the device's Keychain (iOS) / Keystore (Android)
// rather than plain-text storage — appropriate for auth tokens, unlike
// AsyncStorage which stores unencrypted. Small API, three functions.

import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'ridride_access_token';
const REFRESH_TOKEN_KEY = 'ridride_refresh_token';
const DRIVER_ID_KEY = 'ridride_driver_id';

export async function saveSession({ accessToken, refreshToken, driverId }) {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
  await SecureStore.setItemAsync(DRIVER_ID_KEY, driverId);
}

export async function loadSession() {
  const [accessToken, refreshToken, driverId] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.getItemAsync(DRIVER_ID_KEY),
  ]);

  if (!accessToken || !refreshToken) return null;
  return { accessToken, refreshToken, driverId };
}

export async function updateAccessToken(accessToken) {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
}

export async function clearSession() {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.deleteItemAsync(DRIVER_ID_KEY),
  ]);
}