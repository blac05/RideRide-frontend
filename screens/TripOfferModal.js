// screens/TripOfferModal.js
//
// Full-screen overlay shown when the driver's socket receives a
// 'trip:offer' event. Auto-declines if the countdown hits zero, matching
// the backend's own OFFER_TIMEOUT_MS so the UI and server never disagree
// about whether an offer is still live.

import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors } from '../theme';

const OFFER_TIMEOUT_SECONDS = 15; // must match backend OFFER_TIMEOUT_MS

export default function TripOfferModal({ offer, onAccept, onDecline }) {
  const [secondsLeft, setSecondsLeft] = useState(OFFER_TIMEOUT_SECONDS);

  useEffect(() => {
    setSecondsLeft(OFFER_TIMEOUT_SECONDS);

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onDecline(); // timeout behaves the same as a manual decline
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer.tripId]);

  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <Text style={styles.label}>NEW TRIP REQUEST</Text>

        <View style={styles.countdownRow}>
          <View style={styles.countdownCircle}>
            <Text style={styles.countdownText}>{secondsLeft}</Text>
          </View>
          <View style={{ marginLeft: 16, flex: 1 }}>
            <Text style={styles.distanceText}>{(offer.distanceM / 1000).toFixed(1)} km away</Text>
            {offer.dropoffHint ? (
              <Text style={styles.mutedText}>To: {offer.dropoffHint}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.declineButton} onPress={onDecline}>
            <Text style={styles.declineText}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.acceptButton} onPress={onAccept}>
            <Text style={styles.acceptText}>Accept</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  card: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.goldFaint,
    padding: 24,
  },
  label: {
    color: colors.goldDim,
    fontSize: 12,
    letterSpacing: 1.2,
    fontWeight: '700',
    marginBottom: 16,
  },
  countdownRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  countdownCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownText: { color: colors.gold, fontWeight: '800', fontSize: 20 },
  distanceText: { color: colors.textPrimary, fontSize: 20, fontWeight: '700' },
  mutedText: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  buttonRow: { flexDirection: 'row' },
  declineButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginRight: 12,
  },
  declineText: { color: colors.danger, fontWeight: '700', fontSize: 16 },
  acceptButton: {
    flex: 1,
    backgroundColor: colors.gold,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  acceptText: { color: colors.black, fontWeight: '700', fontSize: 16 },
});
