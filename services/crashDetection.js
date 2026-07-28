// services/crashDetection.js
//
// Local, on-device pre-filter. Runs continuously while a shift is active,
// entirely offline — no network calls happen unless the rule-based check
// actually trips, which should be rare. This matters for battery: sampling
// at 50Hz and streaming every reading to a server would drain the phone
// and cost you bandwidth for essentially no benefit, since 99.9% of
// samples are just normal driving.
//
// Two-stage design:
//   1. Local rule (this file) — cheap, runs on-device, catches candidates.
//   2. Server confirmation (backend crashDetectionService.js) — slightly
//      more expensive check on the buffered window, reduces false SOS
//      triggers from potholes/hard braking/phone drops.

import { Accelerometer, Gyroscope } from 'expo-sensors';

const SAMPLE_INTERVAL_MS = 20; // ~50Hz
const BUFFER_WINDOW_MS = 3000; // keep the last 3 seconds
const COOLDOWN_MS = 60000; // don't re-trigger within 60s of a candidate

// Tuned thresholds — these need real-world calibration in a vehicle before
// shipping. Starting points based on typical crash-detection literature:
// a genuine collision produces a much sharper spike than hard braking.
const JERK_THRESHOLD_G = 3.5; // sudden change in acceleration, in g
const ROTATION_THRESHOLD_DPS = 200; // degrees/sec, catches spin-outs

let accelBuffer = [];
let gyroBuffer = [];
let lastAccel = null;
let lastTriggerAt = 0;
let accelSub = null;
let gyroSub = null;

function trimBuffer(buffer, now) {
  return buffer.filter((s) => now - s.t <= BUFFER_WINDOW_MS);
}

/**
 * Starts sensor monitoring. Call this once when the driver goes online.
 * onCandidate fires when the local rule trips — the caller is responsible
 * for sending the buffered window to the backend for confirmation.
 */
export function startCrashDetection(onCandidate) {
  Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);
  Gyroscope.setUpdateInterval(SAMPLE_INTERVAL_MS);

  accelSub = Accelerometer.addListener((data) => {
    const now = Date.now();
    const sample = { ...data, t: now };
    accelBuffer.push(sample);
    accelBuffer = trimBuffer(accelBuffer, now);

    if (lastAccel) {
      const dt = (now - lastAccel.t) / 1000;
      if (dt > 0) {
        const magnitudeDelta = magnitude(data) - magnitude(lastAccel);
        const jerkG = Math.abs(magnitudeDelta) / dt / 9.81;

        if (jerkG >= JERK_THRESHOLD_G && now - lastTriggerAt >= COOLDOWN_MS) {
          maybeTrigger(now, onCandidate, 'jerk');
        }
      }
    }
    lastAccel = sample;
  });

  gyroSub = Gyroscope.addListener((data) => {
    const now = Date.now();
    const sample = { ...data, t: now };
    gyroBuffer.push(sample);
    gyroBuffer = trimBuffer(gyroBuffer, now);

    const rotationDps = magnitude(data) * (180 / Math.PI);
    if (rotationDps >= ROTATION_THRESHOLD_DPS && now - lastTriggerAt >= COOLDOWN_MS) {
      maybeTrigger(now, onCandidate, 'rotation');
    }
  });
}

export function stopCrashDetection() {
  accelSub?.remove();
  gyroSub?.remove();
  accelSub = null;
  gyroSub = null;
  accelBuffer = [];
  gyroBuffer = [];
  lastAccel = null;
}

function maybeTrigger(now, onCandidate, reason) {
  lastTriggerAt = now;
  onCandidate({
    reason,
    accelSamples: [...accelBuffer],
    gyroSamples: [...gyroBuffer],
    triggeredAt: new Date(now).toISOString(),
  });
}

function magnitude({ x, y, z }) {
  return Math.sqrt(x * x + y * y + z * z);
}
