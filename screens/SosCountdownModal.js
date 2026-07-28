// screens/SosCountdownModal.js
//
// Shown when either (a) the backend confirms a crash candidate, or
// (b) the driver manually hits the SOS button. Gives a 10s window to
// cancel — most triggers from sensors will be false positives (hard
// braking, dropping the phone, a rough pothole), and an unwanted
// emergency dispatch is disruptive, so this buffer matters.

import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors } from '../theme';

const COUNTDOWN_SECONDS = 10;

export default function SosCountdownModal({ onCancel, onTimeout }) {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onTimeout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.overlay}>
      <View style={styles.content}>
        <Text style={styles.title}>Are you okay?</Text>
        <Text style={styles.subtitle}>
          We detected a possible incident. Emergency contacts will be alerted in
        </Text>

        <View style={styles.countdownCircle}>
          <Text style={styles.countdownText}>{secondsLeft}</Text>
        </View>

        <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
          <Text style={styles.cancelText}>I'm fine — Cancel</Text>
        </TouchableOpacity>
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
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  content: { alignItems: 'center' },
  title: { color: colors.textPrimary, fontSize: 26, fontWeight: '800', marginBottom: 12 },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 32,
  },
  countdownCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  countdownText: { color: colors.danger, fontSize: 48, fontWeight: '800' },
  cancelButton: {
    backgroundColor: colors.gold,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 40,
  },
  cancelText: { color: colors.black, fontWeight: '700', fontSize: 16 },
});
