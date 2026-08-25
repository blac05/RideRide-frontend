// screens/DriverDashboardScreen.js
//
// The core v1 screen: shift earnings, surge preview, status toggle,
// quick actions. Plain JS functional component + hooks, no TypeScript.

import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { colors } from '../theme';

export default function DriverDashboardScreen({
  shiftEarnings,
  tripsCompleted,
  onlineDurationMinutes,
  isOnline,
  nearbySurgeZones,
  onToggleOnline,
  onOpenHud,
  onVoiceCommand,
  onSos,
  onViewSurgeMap,
  onLogout,
}) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Ride Ride</Text>
        <TouchableOpacity onPress={onLogout}>
          <Text style={styles.logoutLink}>Log out</Text>
        </TouchableOpacity>
      </View>
      <StatusBanner isOnline={isOnline} onToggle={onToggleOnline} />
      <EarningsCard
        shiftEarnings={shiftEarnings}
        trips={tripsCompleted}
        onlineDurationMinutes={onlineDurationMinutes}
      />
      <SurgePreviewCard zones={nearbySurgeZones} onViewMap={onViewSurgeMap} />
      <QuickActionsRow onVoiceCommand={onVoiceCommand} onOpenHud={onOpenHud} onSos={onSos} />
    </ScrollView>
  );
}

function StatusBanner({ isOnline, onToggle }) {
  return (
    <TouchableOpacity
      onPress={onToggle}
      style={[
        styles.card,
        styles.row,
        { backgroundColor: isOnline ? colors.goldFaint : colors.surfaceRaised },
      ]}
    >
      <View
        style={[
          styles.dot,
          { backgroundColor: isOnline ? colors.success : colors.textSecondary },
        ]}
      />
      <Text style={styles.bannerText}>
        {isOnline ? "You're online — matching for trips" : 'Offline — tap to go online'}
      </Text>
    </TouchableOpacity>
  );
}

function EarningsCard({ shiftEarnings, trips, onlineDurationMinutes }) {
  // Simple animated count-up using state + interval, no extra library needed.
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const durationMs = 700;
    const steps = 30;
    const stepMs = durationMs / steps;
    let currentStep = 0;

    const interval = setInterval(() => {
      currentStep += 1;
      const progress = Math.min(1, currentStep / steps);
      setDisplayValue(shiftEarnings * progress);
      if (progress >= 1) clearInterval(interval);
    }, stepMs);

    return () => clearInterval(interval);
  }, [shiftEarnings]);

  const hours = onlineDurationMinutes / 60;
  const perHour = hours > 0 ? shiftEarnings / hours : 0;

  return (
    <View style={styles.card}>
      <Text style={styles.label}>SHIFT EARNINGS</Text>
      <Text style={styles.earningsValue}>${displayValue.toFixed(2)}</Text>

      <View style={[styles.row, { marginTop: 16 }]}>
        <MiniStat label="Trips" value={`${trips}`} />
        <MiniStat
          label="Online"
          value={`${Math.floor(onlineDurationMinutes / 60)}h ${onlineDurationMinutes % 60}m`}
        />
        <MiniStat label="$/hr" value={perHour.toFixed(2)} />
      </View>
    </View>
  );
}

function MiniStat({ label, value }) {
  return (
    <View style={{ marginRight: 24 }}>
      <Text style={styles.miniStatValue}>{value}</Text>
      <Text style={styles.miniStatLabel}>{label}</Text>
    </View>
  );
}

function SurgePreviewCard({ zones, onViewMap }) {
  return (
    <View style={styles.card}>
      <View style={styles.surgeCardHeader}>
        <Text style={styles.label}>⚡ PREDICTED SURGE — NEXT 20 MIN</Text>
        <TouchableOpacity onPress={onViewMap}>
          <Text style={styles.viewMapLink}>View map</Text>
        </TouchableOpacity>
      </View>
      {zones.length === 0 ? (
        <Text style={styles.mutedText}>No significant surge predicted nearby.</Text>
      ) : (
        zones.map((zone) => (
          <View key={zone.label} style={[styles.row, { marginTop: 10 }]}>
            <View
              style={[
                styles.surgeBar,
                { backgroundColor: scoreColor(zone.surgeScore) },
              ]}
            />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.zoneLabel}>{zone.label}</Text>
              <Text style={styles.mutedText}>{zone.etaAway}</Text>
            </View>
            <Text style={[styles.zoneScore, { color: scoreColor(zone.surgeScore) }]}>
              {zone.surgeScore.toFixed(1)}x
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

function scoreColor(score) {
  if (score >= 2.0) return colors.gold;
  if (score >= 1.3) return colors.goldDim;
  return colors.textSecondary;
}

function QuickActionsRow({ onVoiceCommand, onOpenHud, onSos }) {
  return (
    <View style={[styles.row, { marginTop: 8 }]}>
      <TouchableOpacity style={styles.outlineButton} onPress={onVoiceCommand}>
        <Text style={styles.outlineButtonText}>🎙 Voice</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.filledButton} onPress={onOpenHud}>
        <Text style={styles.filledButtonText}>HUD Mode</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.sosButton} onPress={onSos}>
        <Text style={styles.sosButtonText}>SOS</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.black },
  content: { padding: 16 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTitle: { color: colors.gold, fontSize: 16, fontWeight: '800', letterSpacing: 0.4 },
  logoutLink: { color: colors.textSecondary, fontSize: 13 },
  card: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.goldFaint,
    padding: 20,
    marginBottom: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  bannerText: { color: colors.textPrimary, fontWeight: '600', fontSize: 15, flex: 1 },
  label: {
    color: colors.goldDim,
    fontSize: 12,
    letterSpacing: 1.1,
    fontWeight: '700',
    marginBottom: 6,
  },
  surgeCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  viewMapLink: { color: colors.gold, fontSize: 12, fontWeight: '700' },
  earningsValue: { color: colors.gold, fontSize: 44, fontWeight: '800' },
  miniStatValue: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  miniStatLabel: { color: colors.textSecondary, fontSize: 11 },
  mutedText: { color: colors.textSecondary, fontSize: 13 },
  surgeBar: { width: 6, height: 34, borderRadius: 3 },
  zoneLabel: { color: colors.textPrimary, fontWeight: '600' },
  zoneScore: { fontWeight: '800', fontSize: 16 },
  outlineButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.goldDim,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginRight: 12,
  },
  outlineButtonText: { color: colors.gold, fontWeight: '700' },
  filledButton: {
    flex: 1,
    backgroundColor: colors.gold,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginRight: 12,
  },
  filledButtonText: { color: colors.black, fontWeight: '700' },
  sosButton: {
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  sosButtonText: { color: colors.danger, fontWeight: '800' },
});