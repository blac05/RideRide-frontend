// screens/SmartHudDashboard.js
//
// HUD mode: mirrors essential driving data for windshield projection.
// Uses react-native-svg for the earnings graph (canvas-equivalent on RN) -
// install with: npm install react-native-svg

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '../theme';

export default function SmartHudDashboard({
  currentSpeedKmh,
  nextTurnInstruction,
  shiftEarnings,
  earningsTimeline,
  alertRadarCount,
}) {
  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.speedValue}>{Math.round(currentSpeedKmh)}</Text>
          <Text style={styles.speedUnit}>km/h</Text>
        </View>

        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.earningsValue}>${shiftEarnings.toFixed(2)}</Text>
          <Text style={styles.speedUnit}>this shift</Text>
        </View>

        <AlertRadar count={alertRadarCount} />
      </View>

      <View style={styles.graphContainer}>
        <EarningsGraph values={earningsTimeline} />
      </View>

      <View style={styles.turnBanner}>
        <Text style={styles.turnIcon}>↱</Text>
        <Text style={styles.turnText}>{nextTurnInstruction}</Text>
      </View>
    </View>
  );
}

function AlertRadar({ count }) {
  const active = count > 0;
  return (
    <View style={{ alignItems: 'center' }}>
      <View
        style={[
          styles.radarCircle,
          { borderColor: active ? colors.danger : colors.goldFaint },
        ]}
      >
        <Text style={{ color: active ? colors.danger : colors.textSecondary, fontWeight: 'bold' }}>
          {count}
        </Text>
      </View>
      <Text style={styles.speedUnit}>alerts</Text>
    </View>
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

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  const fillPath =
    `M ${points[0].x} ${height} ` +
    points.map((p) => `L ${p.x} ${p.y}`).join(' ') +
    ` L ${points[points.length - 1].x} ${height} Z`;

  const last = points[points.length - 1];

  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="fillGradient" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.gold} stopOpacity={0.25} />
          <Stop offset="1" stopColor={colors.gold} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={fillPath} fill="url(#fillGradient)" />
      <Path d={linePath} stroke={colors.gold} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Circle cx={last.x} cy={last.y} r={5} fill={colors.gold} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black, padding: 20 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  speedValue: { color: colors.gold, fontSize: 64, fontWeight: '800' },
  speedUnit: { color: colors.textSecondary, fontSize: 12 },
  earningsValue: { color: colors.gold, fontSize: 40, fontWeight: '700' },
  radarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  graphContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', marginVertical: 12 },
  turnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.goldFaint,
    padding: 16,
  },
  turnIcon: { color: colors.gold, fontSize: 24, marginRight: 12 },
  turnText: { color: colors.textPrimary, fontSize: 18, fontWeight: '600', flex: 1 },
});
