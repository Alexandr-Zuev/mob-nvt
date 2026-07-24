import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { getTheme, getStatusColor } from '../theme';
import { useSettings } from '../store/SettingsContext';
import { CargoStatus } from '../types';

interface ProgressIndicatorProps {
  percentage: number;
  status: CargoStatus;
}

export const ProgressIndicator: React.FC<ProgressIndicatorProps> = ({
  percentage,
  status,
}) => {
  const { settings } = useSettings();
  const isDark = settings.theme === 'dark';
  const theme = getTheme(isDark);
  const color = getStatusColor(status, isDark);

  // Animated style for smooth progress
  const animatedStyle = useAnimatedStyle(() => {
    return {
      width: withSpring(`${percentage}%`, {
        damping: 15,
        stiffness: 100,
      }),
    };
  });

  return (
    <View style={styles.container}>
      <View style={[styles.track, { backgroundColor: theme.border }]}>
        <Animated.View
          style={[
            animatedStyle,
            styles.fill,
            { backgroundColor: color },
          ]}
        />
      </View>
      <Text style={[styles.percentageText, { color: theme.text }]}>
        {percentage.toFixed(1)}%
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 20,
  },
  track: {
    height: 20,
    borderRadius: 10,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 10,
  },
  percentageText: {
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 10,
  },
});
