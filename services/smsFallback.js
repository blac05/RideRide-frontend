// services/smsFallback.js
//
// Last-resort path when the phone has no data connection (the WS/REST
// calls to the backend would just hang or fail). Native SMS doesn't need
// a data connection, only cell signal for text — which is available in
// more dead zones than data is. This opens the device's own SMS app
// pre-filled; it does NOT send silently, since that requires OS-level
// permissions most platforms restrict for good reason (SMS-sending
// malware is a known abuse pattern) — the driver still has to hit send,
// but the app has done all the work of composing it with location.

import { Linking, Platform } from 'react-native';

// Replace with your actual emergency contact / dispatch number config,
// likely per-driver from their profile rather than hardcoded.
const EMERGENCY_SMS_NUMBER = '+10000000000';

export async function sendEmergencySms({ lat, lng, driverName }) {
  const mapsLink = `https://maps.google.com/?q=${lat},${lng}`;
  const body = encodeURIComponent(
    `RIDE RIDE SOS: ${driverName || 'Driver'} may need help. Location: ${mapsLink}`,
  );

  // sms: URI scheme differs slightly by platform for the body param
  const url =
    Platform.OS === 'ios'
      ? `sms:${EMERGENCY_SMS_NUMBER}&body=${body}`
      : `sms:${EMERGENCY_SMS_NUMBER}?body=${body}`;

  const canOpen = await Linking.canOpenURL(url);
  if (canOpen) {
    await Linking.openURL(url);
    return true;
  }
  return false;
}
