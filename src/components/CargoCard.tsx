import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { getTheme, getStatusColor } from '../theme';
import { useSettings } from '../store/SettingsContext';
import { CargoItem } from '../types';

interface CargoCardProps {
  cargo: CargoItem;
  index?: number;
}

export const CargoCard: React.FC<CargoCardProps> = ({ cargo, index = 0 }) => {
  const { settings } = useSettings();
  const isDark = settings.theme === 'dark';
  const theme = getTheme(isDark);
  const statusColor = getStatusColor(cargo.status, isDark);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const formatWeight = (weight: number) => {
    if (settings.unit === 't') {
      return `${(weight / 1000).toFixed(2)} т`;
    }
    return `${weight} кг`;
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'normal':
        return 'Норма';
      case 'warning':
        return 'Внимание';
      case 'overload':
        return 'Перегруз';
      default:
        return status;
    }
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 50).duration(300)}
      style={[styles.card, { backgroundColor: theme.cardBackground }]}
    >
      <View style={styles.header}>
        <Text style={[styles.cargoName, { color: theme.text }]}>
          {cargo.name}
        </Text>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: statusColor },
          ]}
        >
          <Text style={styles.statusText}>{getStatusText(cargo.status)}</Text>
        </View>
      </View>
      <View style={styles.details}>
        <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
          Вес:
        </Text>
        <Text style={[styles.detailValue, { color: theme.text }]}>
          {formatWeight(cargo.weight)}
        </Text>
      </View>
      <View style={styles.details}>
        <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
          Дата:
        </Text>
        <Text style={[styles.detailValue, { color: theme.text }]}>
          {formatDate(cargo.date)}
        </Text>
      </View>
      <View style={styles.details}>
        <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
          ID:
        </Text>
        <Text style={[styles.detailValue, { color: theme.text }]}>
          {cargo.id}
        </Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cargoName: {
    fontSize: 18,
    fontWeight: 'bold',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  details: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailLabel: {
    fontSize: 14,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
  },
});
