// components/AppLogo.js
//
// Drop your logo file at: frontend-js/public/logo.png
// (create the "public" folder if it doesn't exist yet — Expo will bundle
// anything referenced via require() regardless of folder name, so this
// works the same as it would in "assets/logo.png", just using the path
// you asked for)
//
// Usage anywhere in the app:
//   import AppLogo from '../components/AppLogo';
//   <AppLogo />                 -> default size
//   <AppLogo size={120} />      -> custom size

import React from 'react';
import { Image, StyleSheet } from 'react-native';

export default function AppLogo({ size = 72, style }) {
  return (
    <Image
      source={require('../public/logo.png')}
      style={[styles.logo, { width: size, height: size }, style]}
      resizeMode="contain"
    />
  );
}

const styles = StyleSheet.create({
  logo: {
    alignSelf: 'center',
  },
});