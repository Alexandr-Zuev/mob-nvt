import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { ThemeColors } from '../../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const RING_SIZE = Math.min(SCREEN_WIDTH * 0.62, 250);
const RING_THICKNESS = 16;

interface WeightDisplayProps {
  weight: number;
  unit: string;
  isStable: boolean;
  isConnected: boolean;
  theme: ThemeColors;
}

export const WeightDisplay: React.FC<WeightDisplayProps> = ({
  weight,
  unit,
  isStable,
  isConnected,
  theme,
}) => {
  const statusColor = !isConnected
    ? theme.error
    : isStable
    ? theme.success
    : theme.warning;

  const statusLabel = !isConnected
    ? 'НЕТ ПОДКЛЮЧЕНИЯ'
    : isStable
    ? 'СТАБИЛЬНО'
    : 'СТАБИЛИЗАЦИЯ';

  const percentage = Math.min((weight / 100) * 100, 100);

  return (
    <View style={styles.container}>
      {/* Glow */}
      <View
        style={[
          styles.glow,
          {
            width: RING_SIZE * 0.9,
            height: RING_SIZE * 0.9,
            borderRadius: RING_SIZE * 0.45,
            backgroundColor: statusColor + '30',
          },
        ]}
      />
      {/* Ring */}
      <View style={styles.ringWrapper}>
        {/* Background ring */}
        <View
          style={[
            styles.ringBg,
            {
              width: RING_SIZE,
              height: RING_SIZE,
              borderRadius: RING_SIZE / 2,
              borderWidth: RING_THICKNESS,
              borderColor: theme.border,
            },
          ]}
        />
        {/* Progress ring (simplified - shows quarter arcs) */}
        {isConnected && weight > 0 && (
          <View
            style={[
              styles.ringProgress,
              {
                width: RING_SIZE,
                height: RING_SIZE,
                borderRadius: RING_SIZE / 2,
                borderWidth: RING_THICKNESS,
                borderColor: statusColor,
                borderRightColor: 'transparent',
                borderLeftColor: 'transparent',
                borderTopColor: 'transparent',
                transform: [
                  { rotate: '-90deg' },
                  { rotate: `${(percentage / 100) * 360}deg` },
                ],
              },
            ]}
          />
        )}
        {/* Center */}
        <View style={styles.center}>
          <Text style={[styles.weightValue, { color: theme.text }]}>
            {weight.toFixed(2)}
          </Text>
          <Text style={[styles.weightUnit, { color: theme.textSecondary }]}>
            {unit}
          </Text>
          <View style={[styles.statusPill, { backgroundColor: statusColor + '20' }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>
              ● {statusLabel}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
    position: 'relative',
    height: RING_SIZE + 40,
  },
  glow: {
    position: 'absolute',
  },
  ringWrapper: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    width: RING_SIZE,
    height: RING_SIZE,
  },
  ringBg: {
    position: 'absolute',
  },
  ringProgress: {
    position: 'absolute',
  },
  center: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  weightValue: {
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 52,
  },
  weightUnit: {
    fontSize: 16,
    marginTop: -2,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});