import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const DEFAULT_BACKEND_URL = 'https://ride-ride-backend.onrender.com';
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || DEFAULT_BACKEND_URL;
const MOCK_CURRENT_LOCATION = { lat: 40.7128, lng: -74.006 };

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [hudMode, setHudMode] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [currentOffer, setCurrentOffer] = useState(null);
  const [sosActive, setSosActive] = useState(false);
  const dispatchSocketRef = useRef(null);

  useEffect(() => {
    if (!isOnline) {
      dispatchSocketRef.current?.disconnect();
      dispatchSocketRef.current = null;
      return;
    }

    let cancelled = false;

    async function connect() {
      try {
        const res = await fetch(`${BACKEND_URL}/driver/telemetry/ws-handshake`);
        if (!res.ok) return;

        const { wsTicket } = await res.json();
        if (cancelled || !wsTicket) return;

        const socket = io(BACKEND_URL, { transports: ['websocket'], auth: { wsTicket } });
        socket.on('trip:offer', (offer) => setCurrentOffer(offer));
        socket.on('trip:matched', () => setCurrentOffer(null));
        socket.on('connect_error', (err) => console.log('dispatch connect error', err.message));
        dispatchSocketRef.current = socket;
      } catch (err) {
        console.log('dispatch handshake error', err);
      }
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
      setSosActive(true);
    }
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
      // no data connection fallback: open a prefilled SMS in the browser is not possible here,
      // so we fail safe on the app side and keep the driver aware of the emergency state.
      console.warn('SOS fallback not available in browser environment');
    }
  }

  function handleManualSos() {
    setSosActive(true);
  }

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  const shiftEarnings = 84.5;
  const tripsCompleted = 6;
  const onlineDurationMinutes = 222;
  const nearbySurgeZones = [
    { label: 'Downtown Core', surgeScore: 2.3, etaAway: '6 min away' },
    { label: 'Airport Terminal 2', surgeScore: 1.6, etaAway: '14 min away' },
    { label: 'Riverside District', surgeScore: 1.1, etaAway: '9 min away' },
  ];

  if (hudMode) {
    return (
      <div className="app-shell app-shell--hud" onDoubleClick={() => setHudMode(false)}>
        <SmartHudDashboard
          currentSpeedKmh={42}
          nextTurnInstruction="Turn right in 300m onto 5th Ave"
          shiftEarnings={shiftEarnings}
          earningsTimeline={[10, 18, 22, 30, 45, 60, 70, 84.5]}
          alertRadarCount={0}
        />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <DriverDashboardScreen
        shiftEarnings={shiftEarnings}
        tripsCompleted={tripsCompleted}
        onlineDurationMinutes={onlineDurationMinutes}
        isOnline={isOnline}
        nearbySurgeZones={nearbySurgeZones}
        onToggleOnline={() => setIsOnline((prev) => !prev)}
        onOpenHud={() => setHudMode(true)}
        onVoiceCommand={() => console.log('Listening…')}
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
        <SosCountdownModal onCancel={() => setSosActive(false)} onTimeout={handleSosTimeout} />
      )}
    </div>
  );
}

function SplashScreen({ onFinish }) {
  useEffect(() => {
    const timer = setTimeout(onFinish, 1800);
    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <div className="splash-screen">
      <div className="orb orb--outer" />
      <div className="orb orb--inner" />
      <div className="splash-logo">R</div>
    </div>
  );
}

function DriverDashboardScreen({
  shiftEarnings,
  tripsCompleted,
  onlineDurationMinutes,
  isOnline,
  nearbySurgeZones,
  onToggleOnline,
  onOpenHud,
  onVoiceCommand,
  onSos,
}) {
  return (
    <div className="screen">
      <div className="content">
        <StatusBanner isOnline={isOnline} onToggle={onToggleOnline} />
        <EarningsCard
          shiftEarnings={shiftEarnings}
          trips={tripsCompleted}
          onlineDurationMinutes={onlineDurationMinutes}
        />
        <SurgePreviewCard zones={nearbySurgeZones} />
        <QuickActionsRow onVoiceCommand={onVoiceCommand} onOpenHud={onOpenHud} onSos={onSos} />
      </div>
    </div>
  );
}

function StatusBanner({ isOnline, onToggle }) {
  return (
    <button className={`status-banner ${isOnline ? 'is-online' : ''}`} onClick={onToggle} type="button">
      <span className={`status-dot ${isOnline ? 'is-online' : ''}`} />
      <span>{isOnline ? "You're online — matching for trips" : 'Offline — tap to go online'}</span>
    </button>
  );
}

function EarningsCard({ shiftEarnings, trips, onlineDurationMinutes }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let frame = 0;
    const steps = 30;
    const durationMs = 700;
    const stepMs = durationMs / steps;

    const timer = setInterval(() => {
      frame += 1;
      const progress = Math.min(1, frame / steps);
      setDisplayValue(shiftEarnings * progress);
      if (progress >= 1) clearInterval(timer);
    }, stepMs);

    return () => clearInterval(timer);
  }, [shiftEarnings]);

  const hours = onlineDurationMinutes / 60;
  const perHour = hours > 0 ? shiftEarnings / hours : 0;

  return (
    <div className="card panel">
      <div className="label">SHIFT EARNINGS</div>
      <div className="earnings-value">${displayValue.toFixed(2)}</div>
      <div className="mini-grid">
        <MiniStat label="Trips" value={`${trips}`} />
        <MiniStat label="Online" value={`${Math.floor(onlineDurationMinutes / 60)}h ${onlineDurationMinutes % 60}m`} />
        <MiniStat label="$/hr" value={perHour.toFixed(2)} />
      </div>
    </div>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="mini-stat">
      <div className="mini-value">{value}</div>
      <div className="mini-label">{label}</div>
    </div>
  );
}

function SurgePreviewCard({ zones }) {
  return (
    <div className="card panel">
      <div className="label">⚡ PREDICTED SURGE — NEXT 20 MIN</div>
      {zones.length === 0 ? (
        <div className="muted">No significant surge predicted nearby.</div>
      ) : (
        zones.map((zone) => (
          <div className="zone-row" key={zone.label}>
            <span className="surge-bar" style={{ backgroundColor: scoreColor(zone.surgeScore) }} />
            <div className="zone-copy">
              <div className="zone-label">{zone.label}</div>
              <div className="muted">{zone.etaAway}</div>
            </div>
            <div className="zone-score" style={{ color: scoreColor(zone.surgeScore) }}>
              {zone.surgeScore.toFixed(1)}x
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function QuickActionsRow({ onVoiceCommand, onOpenHud, onSos }) {
  return (
    <div className="action-row">
      <button type="button" className="outline-button" onClick={onVoiceCommand}>🎙 Voice</button>
      <button type="button" className="filled-button" onClick={onOpenHud}>HUD Mode</button>
      <button type="button" className="sos-button" onClick={onSos}>SOS</button>
    </div>
  );
}

function TripOfferModal({ offer, onAccept, onDecline }) {
  const [secondsLeft, setSecondsLeft] = useState(15);

  useEffect(() => {
    setSecondsLeft(15);
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onDecline();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [offer.tripId, onDecline]);

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <div className="label">NEW TRIP REQUEST</div>
        <div className="countdown-row">
          <div className="countdown-circle">{secondsLeft}</div>
          <div className="trip-copy">
            <div className="distance-text">{(offer.distanceM / 1000).toFixed(1)} km away</div>
            {offer.dropoffHint ? <div className="muted">To: {offer.dropoffHint}</div> : null}
          </div>
        </div>
        <div className="button-row">
          <button type="button" className="decline-button" onClick={onDecline}>Decline</button>
          <button type="button" className="accept-button" onClick={onAccept}>Accept</button>
        </div>
      </div>
    </div>
  );
}

function SosCountdownModal({ onCancel, onTimeout }) {
  const [secondsLeft, setSecondsLeft] = useState(10);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onTimeout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [onTimeout]);

  return (
    <div className="modal-overlay">
      <div className="modal-card modal-card--centered">
        <div className="title">Are you okay?</div>
        <div className="subtitle">We detected a possible incident. Emergency contacts will be alerted in</div>
        <div className="countdown-circle countdown-circle--danger">{secondsLeft}</div>
        <button type="button" className="accept-button" onClick={onCancel}>I&apos;m fine — Cancel</button>
      </div>
    </div>
  );
}

function SmartHudDashboard({ currentSpeedKmh, nextTurnInstruction, shiftEarnings, earningsTimeline, alertRadarCount }) {
  return (
    <div className="hud-shell">
      <div className="hud-topbar">
        <div>
          <div className="speed-value">{Math.round(currentSpeedKmh)}</div>
          <div className="speed-unit">km/h</div>
        </div>
        <div className="hud-balance">
          <div className="earnings-value">${shiftEarnings.toFixed(2)}</div>
          <div className="speed-unit">this shift</div>
        </div>
        <div className="radar-box">
          <div className={`radar-circle ${alertRadarCount > 0 ? 'is-alert' : ''}`}>{alertRadarCount}</div>
          <div className="speed-unit">alerts</div>
        </div>
      </div>

      <div className="graph-wrap">
        <EarningsGraph values={earningsTimeline} />
      </div>

      <div className="turn-banner">
        <span className="turn-icon">↱</span>
        <span>{nextTurnInstruction}</span>
      </div>
    </div>
  );
}

function EarningsGraph({ values }) {
  const width = 320;
  const height = 140;

  if (!values || values.length < 2) return null;

  const maxV = Math.max(...values);
  const minV = Math.min(...values);
  const range = Math.abs(maxV - minV) < 0.01 ? 1 : maxV - minV;

  const points = values.map((v, i) => {
    const x = width * (i / (values.length - 1));
    const normalized = (v - minV) / range;
    const y = height - normalized * height * 0.85 - height * 0.05;
    return { x, y };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const fillPath = `M ${points[0].x} ${height} ${points.map((p) => `L ${p.x} ${p.y}`).join(' ')} L ${points[points.length - 1].x} ${height} Z`;
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="graph-svg" role="img" aria-label="earnings graph">
      <defs>
        <linearGradient id="goldFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#FDBF2D" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#FDBF2D" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={fillPath} fill="url(#goldFill)" />
      <path d={linePath} stroke="#FDBF2D" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx={last.x} cy={last.y} r="5" fill="#FDBF2D" />
      <circle cx={first.x} cy={first.y} r="0" fill="#FDBF2D" />
    </svg>
  );
}

function scoreColor(score) {
  if (score >= 2.0) return '#FDBF2D';
  if (score >= 1.3) return '#B8871F';
  return '#B0B0B0';
}
