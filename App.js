// App.js
//
// Entry point. This is the file React Native actually runs first.
// Auth now gates everything else: on launch, it checks for a stored
// session; if none exists (or it's invalid), the driver sees
// LoginScreen -> OtpVerifyScreen before anything else renders.

import React, { useEffect, useRef, useState } from 'react';
import { StatusBar, TouchableWithoutFeedback, View, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { io } from 'socket.io-client';
import DriverDashboardScreen from './screens/DriverDashboardScreen';
import SmartHudDashboard from './screens/SmartHudDashboard';
import TripOfferModal from './screens/TripOfferModal';
import SosCountdownModal from './screens/SosCountdownModal';
import LoginScreen from './screens/LoginScreen';
import OtpVerifyScreen from './screens/OtpVerifyScreen';
import Splash3D from './components/Splash3D';
import SurgeMapScreen from './screens/SurgeMapScreen';
import { startCrashDetection, stopCrashDetection } from './services/crashDetection';
import { sendEmergencySms } from './services/smsFallback';
import { loadSession, saveSession, clearSession } from './services/authStorage';
import { setTokens, setSessionExpiredHandler, authFetch } from './services/apiClient';
import { logout as logoutApi } from './services/authApi';
import { colors } from './theme';

// Placeholder until expo-location is wired in — swap for a real GPS read.
const MOCK_CURRENT_LOCATION = { lat: 40.7128, lng: -74.006 };

export default function App() {
  // 'checking' | 'loggedOut' | 'awaitingOtp' | 'loggedIn'
  const [authStatus, setAuthStatus] = useState('checking');
  const [pendingPhoneNumber, setPendingPhoneNumber] = useState(null);
  const [refreshTokenForLogout, setRefreshTokenForLogout] = useState(null);

  const [showSplash, setShowSplash] = useState(true);
  const [hudMode, setHudMode] = useState(false);
  const [showSurgeMap, setShowSurgeMap] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [currentOffer, setCurrentOffer] = useState(null);
  const [sosActive, setSosActive] = useState(false);
  const dispatchSocketRef = useRef(null);

  // On launch: try to restore a session from secure storage. If found,
  // load its tokens into apiClient and skip straight past login.
  useEffect(() => {
    (async () => {
      const session = await loadSession();
      if (session) {
        setTokens({ accessToken: session.accessToken, refreshToken: session.refreshToken });
        setRefreshTokenForLogout(session.refreshToken);
        setAuthStatus('loggedIn');
      } else {
        setAuthStatus('loggedOut');
      }
    })();

    // If a silent token refresh ever fails (refresh token expired/revoked),
    // apiClient calls this to drop the driver back to login.
    setSessionExpiredHandler(() => {
      setAuthStatus('loggedOut');
      setIsOnline(false);
    });
  }, []);

  async function handleVerified({ accessToken, refreshToken, driver }) {
    setTokens({ accessToken, refreshToken });
    await saveSession({ accessToken, refreshToken, driverId: driver.id });
    setRefreshTokenForLogout(refreshToken);
    setAuthStatus('loggedIn');
  }

  async function handleLogout() {
    setIsOnline(false);
    await logoutApi(refreshTokenForLogout);
    await clearSession();
    setAuthStatus('loggedOut');
  }

  // Connect to the dispatch socket only while the driver is online —
  // matches how mockDriverLocations marks a driver 'online'/'offline'
  // on the backend based on this same connect/disconnect lifecycle.
  useEffect(() => {
    if (!isOnline || authStatus !== 'loggedIn') {
      dispatchSocketRef.current?.disconnect();
      dispatchSocketRef.current = null;
      return;
    }

    let cancelled = false;

    async function connect() {
      // Get a short-lived WS ticket, same handshake used by telemetry —
      // authFetch attaches the driver's real JWT automatically now.
      const res = await authFetch('/driver/telemetry/ws-handshake');
      const { wsTicket } = await res.json();
      if (cancelled) return;

      const socket = io('http://localhost:3000/dispatch', { auth: { wsTicket } });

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
  }, [isOnline, authStatus]);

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
    if (!isOnline || authStatus !== 'loggedIn') {
      stopCrashDetection();
      return;
    }

    startCrashDetection(handleCrashCandidate);
    return () => stopCrashDetection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, authStatus]);

  async function handleCrashCandidate(candidate) {
    try {
      const res = await authFetch('/safety/crash-candidate', {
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
      await authFetch('/safety/sos-trigger', {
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

  // --- Auth gate: nothing below this renders until authStatus is 'loggedIn' ---

  if (authStatus === 'checking') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.gold} size="large" />
      </View>
    );
  }

  if (authStatus === 'loggedOut') {
    return (
      <LoginScreen
        onCodeSent={(phoneNumber) => {
          setPendingPhoneNumber(phoneNumber);
          setAuthStatus('awaitingOtp');
        }}
      />
    );
  }

  if (authStatus === 'awaitingOtp') {
    return (
      <OtpVerifyScreen
        phoneNumber={pendingPhoneNumber}
        onVerified={handleVerified}
        onBack={() => setAuthStatus('loggedOut')}
      />
    );
  }

  // --- authStatus === 'loggedIn' from here down — this is the app you had before ---

  if (showSplash) {
    return <Splash3D onFinish={() => setShowSplash(false)} />;
  }

  if (showSurgeMap) {
    return <SurgeMapScreen onClose={() => setShowSurgeMap(false)} />;
  }

  // Mock data - replace with real state from your API client once the
  // rest of the endpoints (wallet, earnings history) are wired in too.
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
        onViewSurgeMap={() => setShowSurgeMap(true)}
        onLogout={handleLogout}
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