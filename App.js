// App.js
//
// Entry point. This is the file React Native actually runs first.
// It holds the state that would normally come from your API calls
// (mocked here) and passes it down into whichever screen is active.

import React, { useEffect, useRef, useState } from 'react';
import { StatusBar, TouchableWithoutFeedback } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { io } from 'socket.io-client';
import DriverDashboardScreen from './screens/DriverDashboardScreen';
import SmartHudDashboard from './screens/SmartHudDashboard';
import TripOfferModal from './screens/TripOfferModal';
import SosCountdownModal from './screens/SosCountdownModal';
import Splash3D from './components/Splash3D';
import { startCrashDetection, stopCrashDetection } from './services/crashDetection';
import { sendEmergencySms } from './services/smsFallback';
import { colors } from './theme';
import AppLogo from './components/AppLogo';
   // ...
   <AppLogo size={80} />

// Replace with your laptop's local IP when testing on a real device —
// "localhost" on a phone means the phone itself, not your computer.
const BACKEND_URL = 'http://localhost:3000';

// Placeholder until expo-location is wired in — swap for a real GPS read.
const MOCK_CURRENT_LOCATION = { lat: 40.7128, lng: -74.006 };

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [hudMode, setHudMode] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [currentOffer, setCurrentOffer] = useState(null);
  const [sosActive, setSosActive] = useState(false);
  const dispatchSocketRef = useRef(null);

  // Connect to the dispatch socket only while the driver is online —
  // matches how mockDriverLocations marks a driver 'online'/'offline'
  // on the backend based on this same connect/disconnect lifecycle.
  useEffect(() => {
    if (!isOnline) {
      dispatchSocketRef.current?.disconnect();
      dispatchSocketRef.current = null;
      return;
    }

    let cancelled = false;

    async function connect() {
      // Get a short-lived WS ticket, same handshake used by telemetry.
      const res = await fetch(`${BACKEND_URL}/driver/telemetry/ws-handshake`);
      const { wsTicket } = await res.json();
      if (cancelled) return;

      const socket = io(`${BACKEND_URL}/dispatch`, { auth: { wsTicket } });

      socket.on('trip:offer', (offer) => setCurrentOffer(offer));
      socket.on('trip:matched', () => setCurrentOffer(null));
      socket.on('connect_error', (err) => console.log('dispatch connect error', err.message));

      dispatchSocketRef.current = socket;
    }

    connect();
    return () => {
      cancelled = true;
      dispatchSocketRef.current?.disconnect();
      dispatchSocketRef.current = null;
    };
  }, [isOnline]);

  function respondToOffer(response) {
    if (!currentOffer) return;
    dispatchSocketRef.current?.emit('trip:respond', {
      tripId: currentOffer.tripId,
      response,
    });
    setCurrentOffer(null);
  }

  // Crash detection runs for the whole time the driver is online — this
  // is a safety feature, it shouldn't depend on whether a trip is active.
  useEffect(() => {
    if (!isOnline) {
      stopCrashDetection();
      return;
    }

    startCrashDetection(handleCrashCandidate);
    return () => stopCrashDetection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  async function handleCrashCandidate(candidate) {
    try {
      const res = await fetch(`${BACKEND_URL}/safety/crash-candidate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(candidate),
      });
      const result = await res.json();
      if (result.confirmed) setSosActive(true);
    } catch (err) {
      // Fail SAFE, not silent: if we can't reach the backend to confirm,
      // err on the side of showing the countdown rather than staying
      // quiet — a missed real crash is far worse than an extra cancel tap.
      setSosActive(true);
    }
  }

  function handleSosCancel() {
    setSosActive(false);
  }

  async function handleSosTimeout() {
    setSosActive(false);
    try {
      await fetch(`${BACKEND_URL}/safety/sos-trigger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...MOCK_CURRENT_LOCATION, incidentType: 'crash_suspected' }),
      });
    } catch (err) {
      // No network — this is exactly the dead-zone case the SMS fallback
      // exists for. SMS only needs cell signal, not data.
      await sendEmergencySms(MOCK_CURRENT_LOCATION);
    }
  }

  function handleManualSos() {
    // Skip the crash-candidate confirmation step entirely — a driver
    // deliberately pressing SOS doesn't need a heuristic to agree with them.
    setSosActive(true);
  }

  if (showSplash) {
    return <Splash3D onFinish={() => setShowSplash(false)} />;
  }

  // Mock data - replace with real state from your API client once the
  // rest of the endpoints (surge, wallet, earnings) are wired in too.
  const shiftEarnings = 84.5;
  const tripsCompleted = 6;
  const onlineDurationMinutes = 222; // 3h 42m
  const nearbySurgeZones = [
    { label: 'Downtown Core', surgeScore: 2.3, etaAway: '6 min away' },
    { label: 'Airport Terminal 2', surgeScore: 1.6, etaAway: '14 min away' },
    { label: 'Riverside District', surgeScore: 1.1, etaAway: '9 min away' },
  ];

  if (hudMode) {
    return (
      // Long-press anywhere to exit HUD mode - avoids accidental taps
      // while the phone is mounted on the dashboard.
      <TouchableWithoutFeedback onLongPress={() => setHudMode(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.black }}>
          <StatusBar hidden />
          <SmartHudDashboard
            currentSpeedKmh={42}
            nextTurnInstruction="Turn right in 300m onto 5th Ave"
            shiftEarnings={shiftEarnings}
            earningsTimeline={[10, 18, 22, 30, 45, 60, 70, 84.5]}
            alertRadarCount={0}
          />
        </SafeAreaView>
      </TouchableWithoutFeedback>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.black }}>
      <StatusBar barStyle="light-content" backgroundColor={colors.black} />
      <DriverDashboardScreen
        shiftEarnings={shiftEarnings}
        tripsCompleted={tripsCompleted}
        onlineDurationMinutes={onlineDurationMinutes}
        isOnline={isOnline}
        nearbySurgeZones={nearbySurgeZones}
        onToggleOnline={() => setIsOnline((prev) => !prev)}
        onOpenHud={() => setHudMode(true)}
        onVoiceCommand={() => {
          // Hook into your voice-command service here
          console.log('Listening…');
        }}
        onSos={handleManualSos}
      />

      {currentOffer && (
        <TripOfferModal
          offer={currentOffer}
          onAccept={() => respondToOffer('accept')}
          onDecline={() => respondToOffer('decline')}
        />
      )}

      {sosActive && (
        <SosCountdownModal onCancel={handleSosCancel} onTimeout={handleSosTimeout} />
      )}
    </SafeAreaView>
  );
}
