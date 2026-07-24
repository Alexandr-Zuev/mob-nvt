import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Button,
} from 'react-native';
import { useCargo } from '../hooks/useCargo';
import { useSettings } from '../store/SettingsContext';
import { CargoItem, CargoStatus } from '../types';
import { calculateWeightSummary } from '../api/dataApi';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const RING_SIZE = Math.min(SCREEN_WIDTH * 0.62, 250);
const RING_THICKNESS = 16;

const statusConfig: Record<CargoStatus, { color: string; label: string; glow: string }> = {
  normal: { color: '#00E5A0', label: 'Норма', glow: 'rgba(0, 229, 160, 0.25)' },
  warning: { color: '#FFB300', label: 'Внимание', glow: 'rgba(255, 179, 0, 0.25)' },
  overload: { color: '#FF5252', label: 'Перегруз', glow: 'rgba(255, 82, 82, 0.25)' },
};

const th = {
  dark: {
    bg: '#0B0F1A',
    surface: '#141927',
    surfaceLight: '#1A2035',
    text: '#FFFFFF',
    textSecondary: '#8892B0',
    border: '#1E2640',
  },
  light: {
    bg: '#F0F2F5',
    surface: '#FFFFFF',
    surfaceLight: '#F8F9FB',
    text: '#1A1A2E',
    textSecondary: '#6B7280',
    border: '#E5E7EB',
  },
};

/* ─── Animated Ring Progress ─── */
const RingProgress: React.FC<{
  size: number;
  thickness: number;
  progress: number;
  color: string;
}> = ({ size, thickness, progress, color }) => {
  const radius = size / 2 - thickness / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(Math.max(progress, 0), 100);

  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      {/* Background circle */}
      <View
        style={[
          styles.ringBg,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: thickness,
            borderColor: 'transparent',
          },
        ]}
      />
      {/* Full arc (covers all 4 sides) */}
      <View
        style={[
          styles.ringArc,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: thickness,
            borderColor: color,
            borderRightColor: 'transparent',
            borderLeftColor: 'transparent',
            borderTopColor: 'transparent',
            transform: [{ rotate: '-90deg' }],
          },
        ]}
      />
      {/* Overlay to mask the arc based on progress */}
      {clamped < 100 && (
        <View
          style={[
            styles.ringMask,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: thickness,
              borderColor: 'transparent',
              borderRightColor: color,
              borderLeftColor: color,
              borderBottomColor: color,
              transform: [
                { rotate: '-90deg' },
                { rotate: `${(clamped / 100) * 360}deg` },
              ],
            },
          ]}
        />
      )}
    </View>
  );
};

export const HomeScreen: React.FC = () => {
  const { settings, updateSettings } = useSettings();
  const isDark = settings.theme === 'dark';
  const t = isDark ? th.dark : th.light;

  // Получаем данные через useCargo хук
  const { data: cargoItems, isLoading, isError, error, refetch } = useCargo();

  // Вычисляем сводку прямо здесь (или можно добавить отдельный хук)
  const summary = calculateWeightSummary(cargoItems || []);

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: t.bg }]}>
        <ActivityIndicator size="large" color="#6200ee" />
        <Text style={[styles.loadingText, { color: t.textSecondary }]}>Загрузка данных...</Text>
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.errorContainer, { backgroundColor: t.bg }]}>
        <Text style={[styles.errorText, { color: '#d32f2f' }]}>Ошибка загрузки данных: {error?.message}</Text>
        <Button title="Повторить" onPress={() => refetch()} />
      </View>
    );
  }

  const currentWeight = summary.totalWeight;
  const limit = summary.limit;
  const percentage = summary.percentage;
  const status = summary.status;
  const statusInfo = statusConfig[status];

  const recentCargo = cargoItems.slice(0, 5);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: t.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerTitle, { color: t.text }]}>
            Вес груза
          </Text>
          <Text style={[styles.headerSubtitle, { color: t.textSecondary }]}>
            {new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.settingsBtn, { backgroundColor: t.surface }]}
          onPress={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
        >
          <Text style={[styles.settingsBtnText, { color: t.textSecondary }]}>
            {isDark ? '☀' : '🌙'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Data Source Info */}
      <View style={styles.dataSourceInfo}>
        <Text style={[styles.dataSourceText, { color: t.textSecondary }]}>
          Источник данных: {settings.dataSource === 'mock' ? 'Mock' :
                          settings.dataSource === 'bluetooth' ? 'Bluetooth' : 'WiFi'}
        </Text>
      </View>

      {/* Ring Progress */}
      <View style={styles.ringContainer}>
        {/* Glow effect */}
        <View
          style={[
            styles.ringGlow,
            {
              width: RING_SIZE * 0.9,
              height: RING_SIZE * 0.9,
              borderRadius: RING_SIZE * 0.45,
              backgroundColor: statusInfo.glow,
            },
          ]}
        />
        {/* Ring */}
        <View style={styles.ringWrapper}>
          <RingProgress
            size={RING_SIZE}
            thickness={RING_THICKNESS}
            progress={percentage}
            color={statusInfo.color}
          />
          {/* Center content */}
          <View style={styles.ringCenter}>
            <Text style={[styles.ringValue, { color: t.text }]}>
              {currentWeight.toFixed(1)}
            </Text>
            <Text style={[styles.ringUnit, { color: t.textSecondary }]}>
              {settings.unit}
            </Text>
            <View style={[styles.statusPill, { backgroundColor: statusInfo.color + '18' }]}>
              <Text style={[styles.statusPillText, { color: statusInfo.color }]}>
                ● {statusInfo.label}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={{ fontSize: 20 }}>📦</Text>
          <Text style={[styles.statValue, { color: t.text }]}>
            {cargoItems.length}
          </Text>
          <Text style={[styles.statLabel, { color: t.textSecondary }]}>
            Позиций
          </Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={{ fontSize: 20 }}>🎯</Text>
          <Text style={[styles.statValue, { color: t.text }]}>
            {limit.toFixed(0)}
          </Text>
          <Text style={[styles.statLabel, { color: t.textSecondary }]}>
            Лимит
          </Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={{ fontSize: 20 }}>📊</Text>
          <Text style={[styles.statValue, { color: t.text }]}>
            {percentage.toFixed(0)}%
          </Text>
          <Text style={[styles.statLabel, { color: t.textSecondary }]}>
            Загрузка
          </Text>
        </View>
      </View>

      {/* Recent Cargo */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: t.text }]}>
            Последние грузы
          </Text>
          <TouchableOpacity>
            <Text style={[styles.seeAllText, { color: '#5C7CFA' }]}>
              Все →
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.cargoList}>
          {isLoading ? (
            <Text style={[styles.emptyText, { color: t.textSecondary }]}>
              Загрузка...
            </Text>
          ) : recentCargo.length === 0 ? (
            <Text style={[styles.emptyText, { color: t.textSecondary }]}>
              Нет данных
            </Text>
          ) : (
            recentCargo.map((item: CargoItem) => (
              <CargoItemCard key={item.id} item={item} t={t} />
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
};

/* ─── Cargo Item Card ─── */
const CargoItemCard: React.FC<{ item: CargoItem; t: typeof th.dark }> = ({ item, t }) => {
  const si = statusConfig[item.status];
  return (
    <View style={[styles.cargoItemCard, { backgroundColor: t.surfaceLight, borderColor: t.border }]}>
      <View style={styles.cargoItemLeft}>
        <View style={[styles.statusDot, { backgroundColor: si.color }]} />
        <View>
          <Text style={[styles.cargoItemName, { color: t.text }]}>
            {item.name}
          </Text>
          <Text style={[styles.cargoItemDate, { color: t.textSecondary }]}>
            {new Date(item.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>
      <View style={styles.cargoItemRight}>
        <Text style={[styles.cargoItemWeight, { color: t.text }]}>
          {item.weight} кг
        </Text>
        <Text style={[styles.cargoItemStatus, { color: si.color }]}>
          {si.label}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },

  /* Header */
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: 8,
    marginBottom: 28,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    textTransform: 'capitalize',
    marginTop: 2,
  },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsBtnText: {
    fontSize: 20,
  },

  /* Data Source Info */
  dataSourceInfo: {
    marginBottom: 16,
    padding: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  dataSourceText: {
    fontSize: 14,
  },

  /* Ring */
  ringContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    position: 'relative',
    height: RING_SIZE + 40,
  },
  ringGlow: {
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
  ringArc: {
    position: 'absolute',
  },
  ringMask: {
    position: 'absolute',
  },
  ringCenter: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ringValue: {
    fontSize: 52,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 56,
  },
  ringUnit: {
    fontSize: 16,
    marginTop: -4,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 6,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  /* Stats */
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 32,
  },
  statCard: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 11,
    marginTop: 2,
  },

  /* Section */
  section: {
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '600',
  },

  /* Cargo list */
  cargoList: {
    gap: 10,
  },
  cargoItemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  cargoItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  cargoItemName: {
    fontSize: 15,
    fontWeight: '600',
  },
  cargoItemDate: {
    fontSize: 12,
    marginTop: 2,
  },
  cargoItemRight: {
    alignItems: 'flex-end',
  },
  cargoItemWeight: {
    fontSize: 16,
    fontWeight: '700',
  },
  cargoItemStatus: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
  },
});

