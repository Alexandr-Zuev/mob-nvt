import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
} from 'react-native';
import { useApp } from '../../store/AppContext';
import { getTheme } from '../../theme';
import { RingProgress } from '../../components/RingProgress';
import { WeekStrip, DayData } from '../../components/WeekStrip';
import { StatusIndicator } from '../../components/StatusIndicator';
import { ScaleDevice, MqttConfig } from '../../domain/entities/ScaleDevice';
import { CargoItem, CargoStatus, WeightSummary } from '../../types';
import { fetchCargoItems, calculateWeightSummary } from '../../api/mockApi';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const RING_SIZE = Math.min(SCREEN_WIDTH * 0.72, 260);

const statusConfig: Record<CargoStatus, {
  color: string;
  label: string;
  glow: string;
  gradient: { from: string; to: string };
}> = {
  normal: {
    color: '#00E5A0',
    label: 'Норма',
    glow: 'rgba(0, 229, 160, 0.3)',
    gradient: { from: '#00E5A0', to: '#00C88A' },
  },
  warning: {
    color: '#FFB300',
    label: 'Внимание',
    glow: 'rgba(255, 179, 0, 0.3)',
    gradient: { from: '#FFB300', to: '#FF9800' },
  },
  overload: {
    color: '#FF5252',
    label: 'Перегруз',
    glow: 'rgba(255, 82, 82, 0.3)',
    gradient: { from: '#FF5252', to: '#EF4444' },
  },
};

/* ─── Generate mock week data ─── */
const generateWeekData = (items: CargoItem[]): DayData[] => {
  const days: DayData[] = [];
  const today = new Date();

  for (let i = 6; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];

    const dayItems = items.filter(item => item.date.startsWith(dateStr));
    const weight = dayItems.reduce((sum, item) => sum + item.weight, 0);
    const percentage = Math.min((weight / 1000) * 100, 100);
    const status: CargoStatus = percentage >= 90 ? 'overload' : percentage >= 70 ? 'warning' : 'normal';

    days.push({ date: date.toISOString(), weight, percentage, status });
  }

  return days;
};

/* ─── Connection status pill ─── */
const ConnectionPill: React.FC = () => {
  const app = useApp();
  const theme = getTheme(app.isDark);

  const statusLabels: Record<string, string> = {
    connected: 'Подключено',
    connecting: 'Подключение...',
    disconnected: 'Не подключено',
    error: 'Ошибка',
  };

  const statusColors: Record<string, string> = {
    connected: '#00E5A0',
    connecting: '#FFB300',
    disconnected: '#8892B0',
    error: '#FF5252',
  };

  const isConnected = app.connectionStatus === 'connected';

  return (
    <View style={[styles.connectionPill, { backgroundColor: theme.surface + 'CC' }]}>
      <View style={[styles.pillDot, { backgroundColor: statusColors[app.connectionStatus] }]} />
      <Text style={[styles.pillText, { color: theme.textSecondary }]}>
        {statusLabels[app.connectionStatus]}
      </Text>
      {isConnected && app.connectedDevice && (
        <TouchableOpacity onPress={app.disconnectDevice} style={styles.disconnectSmall}>
          <Text style={[styles.disconnectSmallText, { color: theme.textSecondary }]}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

export const ScaleScreen: React.FC = () => {
  const app = useApp();
  const theme = getTheme(app.isDark);
  const [savedDevices, setSavedDevices] = useState<ScaleDevice[]>([]);
  const [showMqttForm, setShowMqttForm] = useState(false);
  const [mqttConfig, setMqttConfig] = useState<MqttConfig>({
    host: '',
    port: 1883,
    topic: 'scale/data',
    username: '',
    password: '',
  });
  const [cargoItems, setCargoItems] = useState<CargoItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const devices = await app.getSavedDevices();
      setSavedDevices(devices);

      const items = await fetchCargoItems();
      setCargoItems(items);
    } catch (e) {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const summary: WeightSummary = useMemo(() => calculateWeightSummary(cargoItems), [cargoItems]);
  const weekData = useMemo(() => generateWeekData(cargoItems), [cargoItems]);
  const statusInfo = statusConfig[summary.status];

  const handleScan = async () => {
    await app.scanDevices();
    setSavedDevices(app.availableDevices);
  };

  const handleConnect = async (device: ScaleDevice) => {
    await app.connectDevice(device);
  };

  const handleMqttConnect = async () => {
    if (!mqttConfig.host) return;

    const device: ScaleDevice = {
      id: `mqtt-${mqttConfig.host}:${mqttConfig.port}`,
      name: `MQTT ${mqttConfig.host}`,
      type: 'mqtt',
      isConnected: false,
      isFavorite: false,
      config: mqttConfig,
    };

    await app.saveDevice(device);
    await app.connectDevice(device);
  };

  const rssiColor = (rssi?: number) => {
    if (!rssi) return theme.textSecondary;
    if (rssi > -60) return theme.success;
    if (rssi > -80) return theme.warning;
    return theme.error;
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            Вес груза
          </Text>
          <Text style={[styles.headerDate, { color: theme.textSecondary }]}>
            {new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.settingsBtn, { backgroundColor: theme.surface }]}
          onPress={() => app.updateSettings({ theme: app.isDark ? 'light' : 'dark' })}
        >
          <Text style={{ fontSize: 18 }}>
            {app.isDark ? '☀️' : '🌙'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Connection Status */}
      <View style={{ alignItems: 'center', marginBottom: 20 }}>
        <ConnectionPill />
      </View>

      {/* Ring Progress */}
      <View style={styles.ringSection}>
        <RingProgress
          size={RING_SIZE}
          thickness={18}
          progress={summary.percentage}
          colors={statusInfo.gradient}
          glowColor={statusInfo.glow}
        >
          {/* Center content */}
          <View style={styles.ringCenter}>
            <Text style={styles.cargoIcon}>📦</Text>
            {loading ? (
              <Text style={[styles.ringValue, { color: theme.text }]}>—</Text>
            ) : (
              <>
                <Text style={[styles.ringValue, { color: theme.text }]}>
                  {summary.totalWeight.toFixed(0)}
                </Text>
                <Text style={[styles.ringUnit, { color: theme.textSecondary }]}>
                  кг
                </Text>
              </>
            )}
            <View style={[styles.statusPill, { backgroundColor: statusInfo.color + '18' }]}>
              <Text style={[styles.statusPillText, { color: statusInfo.color }]}>
                {statusInfo.label}
              </Text>
            </View>
          </View>
        </RingProgress>
      </View>

      {/* Week Strip */}
      <View style={styles.weekSection}>
        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
          За неделю
        </Text>
        <WeekStrip
          days={weekData}
          limit={summary.limit}
        />
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={{ fontSize: 18, marginBottom: 4 }}>📦</Text>
          <Text style={[styles.statValue, { color: theme.text }]}>
            {cargoItems.length}
          </Text>
          <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
            Позиций
          </Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={{ fontSize: 18, marginBottom: 4 }}>🎯</Text>
          <Text style={[styles.statValue, { color: theme.text }]}>
            {summary.limit.toFixed(0)}
          </Text>
          <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
            Лимит
          </Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={{ fontSize: 18, marginBottom: 4 }}>📊</Text>
          <Text style={[styles.statValue, { color: theme.text }]}>
            {summary.percentage.toFixed(0)}%
          </Text>
          <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
            Загрузка
          </Text>
        </View>
      </View>

      {/* Bluetooth Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Bluetooth-устройства
          </Text>
          <TouchableOpacity
            onPress={handleScan}
            disabled={app.isScanning}
            style={[styles.scanBtn, { backgroundColor: theme.accent }]}
          >
            <Text style={styles.scanBtnText}>
              {app.isScanning ? 'Поиск...' : 'Поиск'}
            </Text>
          </TouchableOpacity>
        </View>

        {savedDevices.length === 0 ? (
          <View style={[styles.emptyState, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ fontSize: 28, marginBottom: 8, opacity: 0.5 }}>📡</Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              Нет устройств
            </Text>
            <Text style={[styles.emptySubtext, { color: theme.textSecondary }]}>
              Нажмите «Поиск»
            </Text>
          </View>
        ) : (
          savedDevices.map((device) => (
            <TouchableOpacity
              key={device.id}
              style={[styles.deviceCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={() => handleConnect(device)}
              activeOpacity={0.7}
            >
              <View style={styles.deviceInfo}>
                <Text style={{ fontSize: 18, marginRight: 10 }}>
                  {device.type === 'ble' ? '📱' : '🌐'}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.deviceName, { color: theme.text }]}>
                    {device.name}
                  </Text>
                  <Text style={[styles.deviceId, { color: theme.textSecondary }]} numberOfLines={1}>
                    {device.id}
                  </Text>
                </View>
              </View>
              <View style={styles.deviceRight}>
                {device.rssi !== undefined && (
                  <Text style={[styles.rssiText, { color: rssiColor(device.rssi) }]}>
                    {device.rssi} dBm
                  </Text>
                )}
                <View style={[styles.connectBtn, { backgroundColor: app.connectedDevice?.id === device.id ? theme.success : theme.accent }]}>
                  <Text style={styles.connectBtnText}>
                    {app.connectedDevice?.id === device.id ? '✓' : 'Подкл.'}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Wi-Fi / MQTT Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Wi-Fi / MQTT
          </Text>
          <TouchableOpacity
            onPress={() => setShowMqttForm(!showMqttForm)}
            style={[styles.toggleBtn, { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1 }]}
          >
            <Text style={[styles.toggleBtnText, { color: theme.textSecondary }]}>
              {showMqttForm ? 'Скрыть' : 'Добавить'}
            </Text>
          </TouchableOpacity>
        </View>

        {showMqttForm && (
          <View style={[styles.mqttForm, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Хост / IP</Text>
              <TextInput
                style={[styles.fieldInput, { color: theme.text, borderColor: theme.border }]}
                value={mqttConfig.host}
                onChangeText={(v) => setMqttConfig({ ...mqttConfig, host: v })}
                placeholder="192.168.1.100"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
              />
            </View>
            <View style={styles.fieldRow}>
              <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Порт</Text>
                <TextInput
                  style={[styles.fieldInput, { color: theme.text, borderColor: theme.border }]}
                  value={String(mqttConfig.port)}
                  onChangeText={(v) => setMqttConfig({ ...mqttConfig, port: parseInt(v) || 1883 })}
                  placeholder="1883"
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="numeric"
                />
              </View>
              <View style={[styles.field, { flex: 2 }]}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Топик</Text>
                <TextInput
                  style={[styles.fieldInput, { color: theme.text, borderColor: theme.border }]}
                  value={mqttConfig.topic}
                  onChangeText={(v) => setMqttConfig({ ...mqttConfig, topic: v })}
                  placeholder="scale/data"
                  placeholderTextColor={theme.textSecondary}
                  autoCapitalize="none"
                />
              </View>
            </View>
            <View style={styles.fieldRow}>
              <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Логин</Text>
                <TextInput
                  style={[styles.fieldInput, { color: theme.text, borderColor: theme.border }]}
                  value={mqttConfig.username}
                  onChangeText={(v) => setMqttConfig({ ...mqttConfig, username: v })}
                  placeholder="необязательно"
                  placeholderTextColor={theme.textSecondary}
                  autoCapitalize="none"
                />
              </View>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Пароль</Text>
                <TextInput
                  style={[styles.fieldInput, { color: theme.text, borderColor: theme.border }]}
                  value={mqttConfig.password}
                  onChangeText={(v) => setMqttConfig({ ...mqttConfig, password: v })}
                  placeholder="необязательно"
                  placeholderTextColor={theme.textSecondary}
                  secureTextEntry
                  autoCapitalize="none"
                />
              </View>
            </View>
            <TouchableOpacity
              style={[styles.mqttConnectBtn, { backgroundColor: mqttConfig.host ? theme.accent : theme.border }]}
              onPress={handleMqttConnect}
              disabled={!mqttConfig.host}
            >
              <Text style={styles.mqttConnectBtnText}>Подключиться</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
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
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerDate: {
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

  /* Connection pill */
  connectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  pillDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  disconnectSmall: {
    marginLeft: 4,
    padding: 2,
  },
  disconnectSmallText: {
    fontSize: 12,
  },

  /* Ring */
  ringSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
  },
  ringCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cargoIcon: {
    fontSize: 32,
    marginBottom: 4,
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

  /* Week */
  weekSection: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    paddingHorizontal: 4,
  },

  /* Stats */
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 28,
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
    marginTop: 2,
  },
  statLabel: {
    fontSize: 11,
    marginTop: 2,
  },

  /* Section */
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  scanBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  scanBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  toggleBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    padding: 32,
    borderRadius: 14,
    borderWidth: 1,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '600',
  },
  emptySubtext: {
    fontSize: 13,
    marginTop: 4,
  },
  deviceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  deviceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  deviceName: {
    fontSize: 15,
    fontWeight: '600',
  },
  deviceId: {
    fontSize: 11,
    marginTop: 2,
  },
  deviceRight: {
    alignItems: 'flex-end',
  },
  rssiText: {
    fontSize: 11,
    marginBottom: 4,
  },
  connectBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  connectBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  mqttForm: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 4,
  },
  field: {
    marginBottom: 12,
  },
  fieldRow: {
    flexDirection: 'row',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  fieldInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  mqttConnectBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  mqttConnectBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});