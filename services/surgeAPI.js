// services/surgeApi.js
//
// Thin wrapper around GET /surge/predictive-grid. Uses authFetch since
// this route now requires a real driver identity (see api-contracts.yaml
// bearerAuth) — the token is attached automatically, and a silent
// refresh happens behind the scenes if it's expired.

import { authFetch } from './apiClient';

/**
 * region is the shape react-native-maps gives you from onRegionChangeComplete:
 * { latitude, longitude, latitudeDelta, longitudeDelta }
 */
export async function fetchSurgeGrid(region, horizonMinutes = 20) {
  const minLat = region.latitude - region.latitudeDelta / 2;
  const maxLat = region.latitude + region.latitudeDelta / 2;
  const minLng = region.longitude - region.longitudeDelta / 2;
  const maxLng = region.longitude + region.longitudeDelta / 2;

  const bbox = `${minLng},${minLat},${maxLng},${maxLat}`;
  const path = `/surge/predictive-grid?bbox=${bbox}&horizonMinutes=${horizonMinutes}`;

  const res = await authFetch(path);
  if (!res.ok) throw new Error(`Surge grid request failed: ${res.status}`);
  return res.json();
}