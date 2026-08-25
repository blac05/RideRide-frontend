// screens/OtpVerifyScreen.js
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { verifyOtp, requestOtp } from '../services/authApi';
import { colors } from '../theme';

export default function OtpVerifyScreen({ phoneNumber, onVerified, onBack }) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [resent, setResent] = useState(false);

  async function handleVerify() {
    setError(null);

    if (code.trim().length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }

    setLoading(true);
    try {
      const result = await verifyOtp(phoneNumber, code.trim());
      onVerified(result); // { driver, accessToken, refreshToken, expiresIn }
    } catch (err) {
      setError(err.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    try {
      await requestOtp(phoneNumber);
      setResent(true);
      setTimeout(() => setResent(false), 3000);
    } catch (err) {
      setError('Could not resend code.');
    }
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={onBack} style={styles.backLink}>
        <Text style={styles.backLinkText}>← Change number</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Enter the code</Text>
      <Text style={styles.subtitle}>We sent a 6-digit code to {phoneNumber}</Text>

      <TextInput
        style={styles.input}
        placeholder="000000"
        placeholderTextColor={colors.textSecondary}
        keyboardType="number-pad"
        maxLength={6}
        value={code}
        onChangeText={setCode}
        autoFocus
      />

      {error && <Text style={styles.errorText}>{error}</Text>}
      {resent && <Text style={styles.resentText}>Code resent.</Text>}

      <TouchableOpacity
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={handleVerify}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color={colors.black} />
        ) : (
          <Text style={styles.buttonText}>Verify</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity onPress={handleResend} style={{ marginTop: 16 }}>
        <Text style={styles.resendLink}>Didn't get a code? Resend</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black, justifyContent: 'center', padding: 24 },
  backLink: { position: 'absolute', top: 60, left: 24 },
  backLinkText: { color: colors.gold, fontSize: 14 },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '800', marginBottom: 8 },
  subtitle: { color: colors.textSecondary, fontSize: 14, marginBottom: 28 },
  input: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.goldFaint,
    borderRadius: 14,
    padding: 16,
    color: colors.textPrimary,
    fontSize: 24,
    letterSpacing: 8,
    textAlign: 'center',
    marginBottom: 12,
  },
  errorText: { color: colors.danger, fontSize: 13, marginBottom: 12 },
  resentText: { color: colors.success, fontSize: 13, marginBottom: 12 },
  button: {
    backgroundColor: colors.gold,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: colors.black, fontWeight: '700', fontSize: 16 },
  resendLink: { color: colors.textSecondary, fontSize: 13, textAlign: 'center' },
});