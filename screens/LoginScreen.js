// screens/LoginScreen.js
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { requestOtp } from '../services/authApi';
import { colors } from '../theme';
import AppLogo from '../components/AppLogo';

export default function LoginScreen({ onCodeSent }) {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleSendCode() {
    setError(null);

    if (phoneNumber.trim().length < 8) {
      setError('Enter a valid phone number, including country code.');
      return;
    }

    setLoading(true);
    try {
      await requestOtp(phoneNumber.trim());
      onCodeSent(phoneNumber.trim());
    } catch (err) {
      setError(err.message || 'Could not send code. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppLogo size={64} style={{ marginBottom: 32 }} />
      <Text style={styles.title}>Driver sign in</Text>
      <Text style={styles.subtitle}>We'll text you a 6-digit code to verify your number.</Text>

      <TextInput
        style={styles.input}
        placeholder="+233 20 000 0000"
        placeholderTextColor={colors.textSecondary}
        keyboardType="phone-pad"
        autoComplete="tel"
        value={phoneNumber}
        onChangeText={setPhoneNumber}
      />

      {error && <Text style={styles.errorText}>{error}</Text>}

      <TouchableOpacity
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={handleSendCode}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color={colors.black} />
        ) : (
          <Text style={styles.buttonText}>Send code</Text>
        )}
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.black,
    justifyContent: 'center',
    padding: 24,
  },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '800', marginBottom: 8 },
  subtitle: { color: colors.textSecondary, fontSize: 14, marginBottom: 28 },
  input: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.goldFaint,
    borderRadius: 14,
    padding: 16,
    color: colors.textPrimary,
    fontSize: 16,
    marginBottom: 12,
  },
  errorText: { color: colors.danger, fontSize: 13, marginBottom: 12 },
  button: {
    backgroundColor: colors.gold,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: colors.black, fontWeight: '700', fontSize: 16 },
});