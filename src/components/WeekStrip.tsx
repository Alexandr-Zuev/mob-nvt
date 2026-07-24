import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Svg, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { CargoStatus } from '../types';

export interface DayData {
  date: string;
  weight: number;
  percentage: number;
  status: CargoStatus;
}

export interface WeekStripProps {
  days: DayData[];
  limit: number;
  selectedDayIndex?: number;
  onSelectDay?: (index: number) => void;
}

const RING_SIZE = 36;
const RING_THICKNESS = 4;

const statusColors: Record<CargoStatus, { from: string; to: string }> = {
  normal: { from: '#00E5A0', to: '#00C88A' },
  warning: { from: '#FFB300', to: '#FF9800' },
  overload: { from: '#FF5252', to: '#EF4444' },
};

const dayNames = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const monthNames = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];

const MiniRing: React.FC<{ size: number; thickness: number; progress: number; color: { from: string; to: string }; active?: boolean }> = ({
  size,
  thickness,
  progress,
  color,
  active,
}) => {
  const clamped = Math.min(Math.max(progress, 0), 100);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <Svg width={size} height={size}>
      <Defs>
        <LinearGradient id={`mini-${color.from}-${color.to}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={color.from} />
          <Stop offset="100%" stopColor={color.to} />
        </LinearGradient>
      </Defs>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.06)"
        strokeWidth={thickness}
      />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={`url(#mini-${color.from}-${color.to})`}
        strokeWidth={thickness}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        rotation="-90"
        origin={`${size / 2}, ${size / 2}`}
      />
    </Svg>
  );
};

export const WeekStrip: React.FC<WeekStripProps> = ({
  days,
  limit,
  selectedDayIndex = -1,
  onSelectDay,
}) => {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
      decelerationRate="fast"
      snapToInterval={62}
      snapToAlignment="center"
    >
      {days.map((day, index) => {
        const date = new Date(day.date);
        const isSelected = index === selectedDayIndex;
        const dayStatus = day.percentage >= 90 ? 'overload' : day.percentage >= 70 ? 'warning' : 'normal';
        const color = statusColors[dayStatus];

        return (
          <TouchableOpacity
            key={day.date}
            style={[styles.dayItem, isSelected && styles.dayItemActive]}
            onPress={() => onSelectDay?.(index)}
            activeOpacity={0.7}
          >
            <Text style={[styles.dayName, isSelected ? { color: '#5C7CFA' } : { color: '#8892B0' }]}>
              {dayNames[date.getDay()]}
            </Text>
            <Text style={[styles.dayDate, isSelected ? { color: '#FFFFFF' } : { color: '#FFFFFF' }, { fontWeight: isSelected ? '700' : '500' }]}>
              {date.getDate()}
            </Text>
            <View style={styles.dayRing}>
              <MiniRing
                size={RING_SIZE}
                thickness={RING_THICKNESS}
                progress={day.percentage}
                color={color}
                active={isSelected}
              />
            </View>
            <Text style={[styles.dayWeight, { color: '#FFFFFF' }]} numberOfLines={1}>
              {day.weight.toFixed(0)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  strip: {
    gap: 6,
    paddingBottom: 4,
  },
  dayItem: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dayItemActive: {
    backgroundColor: 'rgba(92,124,250,0.12)',
    borderColor: 'rgba(92,124,250,0.3)',
  },
  dayName: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 2,
  },
  dayDate: {
    fontSize: 13,
    marginBottom: 4,
  },
  dayRing: {
    marginBottom: 4,
  },
  dayWeight: {
    fontSize: 10,
    fontWeight: '600',
    opacity: 0.8,
  },
});
