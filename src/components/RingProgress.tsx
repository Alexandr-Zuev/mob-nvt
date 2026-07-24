import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { Svg, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface RingProgressProps {
  size?: number;
  thickness?: number;
  progress: number; // 0-100
  colors: { from: string; to: string };
  glowColor?: string;
  children?: React.ReactNode;
}

export const RingProgress: React.FC<RingProgressProps> = ({
  size = 260,
  thickness = 18,
  progress,
  colors,
  glowColor = '#5C7CFA',
  children,
}) => {
  const clamped = Math.min(Math.max(progress, 0), 100);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <View style={styles.container}>
      {/* Glow */}
      <View
        style={[
          styles.glow,
          {
            width: size * 0.75,
            height: size * 0.75,
            borderRadius: size * 0.375,
            backgroundColor: glowColor,
            opacity: 0.15,
          },
        ]}
      />
      {/* SVG Ring */}
      <Svg width={size} height={size} style={styles.svg}>
        <Defs>
          <LinearGradient id={`grad-${colors.from}-${colors.to}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={colors.from} />
            <Stop offset="100%" stopColor={colors.to} />
          </LinearGradient>
        </Defs>
        {/* Background track */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={thickness}
        />
        {/* Progress arc */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#grad-${colors.from}-${colors.to})`}
          strokeWidth={thickness}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {/* Center content */}
      <View style={[styles.center, { width: size, height: size }]}>
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    opacity: 0.15,
  },
  svg: {
    position: 'absolute',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
