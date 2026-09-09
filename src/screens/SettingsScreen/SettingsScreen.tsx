import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { getTheme } from '../../theme';
import { ScaleDevice } from '../../domain/entities/ScaleDevice';

export const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const app = useApp();
  const theme = getTheme(app.isDark);
  const insets = useSafeAreaInsets();
  const s = app.settings;

  const [stabilityDelta, setStabilityDelta] = useState(String(s.stabilityDelta));
  const [stabilityTime, setStabilityTime] = useState(String(s.stabilityTime));
  const [autoSaveInterval, setAutoSaveInterval] = useState(String(s.autoSaveInterval));
  const [wifiIp, setWifiIp] = useState(s.wifiIp);
  const [wifiPort, setWifiPort] = useState(String(s.wifiPort));
  const [connectionTimeout, setConnectionTimeout] = useState(String(s.connectionTimeout));
  const [savedDevices, setSavedDevices] = useState<ScaleDevice[]>([]);

  useEffect(() => { loadData(); }, []);
  useEffect(() => {
    setStabilityDelta(String(s.stabilityDelta));
    setStabilityTime(String(s.stabilityTime));
    setAutoSaveInterval(String(s.autoSaveInterval));
    setWifiIp(s.wifiIp);
    setWifiPort(String(s.wifiPort));
    setConnectionTimeout(String(s.connectionTimeout));
  }, [s]);

  const loadData = async () => {
    try { const d = await app.getSavedDevices(); setSavedDevices(d); } catch (e) {}
  };

  const handleReset = () => {
    Alert.alert('Сбросить?', 'Возврат к значениям по умолчанию.', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Сбросить', style: 'destructive', onPress: () => app.resetSettings() },
    ]);
  };

  const handleClearJournal = () => {
    Alert.alert('Очистить?', 'Все записи будут удалены.', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Очистить', style: 'destructive', onPress: async () => {
        await app.deleteAllWeighings(); Alert.alert('Готово');
      }},
    ]);
  };

  const handleScan = async () => {
    navigation.navigate('WifiDeviceList');
  };

  const handleConnectByIp = async () => {
    const ip = wifiIp.trim();
    if (!ip) return;
    const port = parseInt(wifiPort) || 80;
    const device: ScaleDevice = {
      id: ip,
      name: `ESP8266 (${ip})`,
      type: 'wifi',
      isConnected: false,
      isFavorite: false,
      wifiIp: ip,
      wifiPort: port,
    };
    await app.saveDevice(device);
    await app.connectDevice(device);
    loadData();
  };

  const handleConnect = async (device: ScaleDevice) => { await app.connectDevice(device); };

  const rssiColor = (rssi?: number) => {
    if (!rssi) return theme.textTertiary;
    if (rssi > -60) return theme.success;
    if (rssi > -80) return theme.warning;
    return theme.error;
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]} contentContainerStyle={[styles.content, { paddingBottom: Math.max(20, insets.bottom + 20 )}]} showsVerticalScrollIndicator={false}>
      <Text style={[styles.title, { color: theme.text }]}>Настройки</Text>

      {app.connectedDevice && (
        <View style={[styles.connectedBar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.statusDot, { backgroundColor: theme.success }]} />
          <Text style={[styles.connectedText, { color: theme.textSecondary }]}>{app.connectedDevice.name}</Text>
          <TouchableOpacity onPress={app.disconnectDevice}><Text style={[styles.disconnectBtn, { color: theme.error }]}>Откл.</Text></TouchableOpacity>
        </View>
      )}

      <Section title="Устройства" theme={theme}>
        <View style={styles.devicesHeader}>
          <Text style={[styles.devicesCount, { color: theme.textSecondary }]}>{savedDevices.length} устройств</Text>
          <TouchableOpacity onPress={handleScan} disabled={app.isScanning} style={[styles.scanBtn, { backgroundColor: theme.accent }]}>
            <Text style={styles.scanBtnText}>{app.isScanning ? '...' : 'Подключить'}</Text>
          </TouchableOpacity>
        </View>

        {savedDevices.length === 0 ? (
          <Text style={[styles.emptyText, { color: theme.textTertiary }]}>Нет сохранённых</Text>
        ) : (
          savedDevices.map((device) => (
            <View key={device.id} style={[styles.deviceRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.deviceRowLeft}>
                <Text style={{ fontSize: 14, marginRight: 10, opacity: 0.5 }}>W</Text>
                <View>
                  <Text style={[styles.deviceName, { color: theme.text }]} numberOfLines={1}>{device.name}</Text>
                  <Text style={[styles.deviceId, { color: theme.textTertiary }]} numberOfLines={1}>{device.id}</Text>
                </View>
              </View>
              <View style={styles.deviceRowRight}>
                {device.rssi !== undefined && <Text style={[styles.rssiText, { color: rssiColor(device.rssi) }]}>{device.rssi}</Text>}
                <View style={[styles.connectBtn, { backgroundColor: app.connectedDevice?.id === device.id ? theme.success : theme.border }]}>
                  <Text style={styles.connectBtnText}>{app.connectedDevice?.id === device.id ? '✓' : '—'}</Text>
                </View>
              </View>
            </View>
          ))
        )}
      </Section>

      <Section title="Подключение" theme={theme}>
        <SettingRow label="IP-адрес" theme={theme}>
          <TextInput style={[styles.wifiInput, { color: theme.text, borderColor: theme.border }]} value={wifiIp} onChangeText={setWifiIp} onBlur={() => app.updateSettings({ wifiIp })} placeholder="192.168.4.1" placeholderTextColor={theme.textTertiary} autoCapitalize="none" keyboardType="numbers-and-punctuation" />
        </SettingRow>
        <SettingRow label="Порт" theme={theme}>
          <TextInput style={[styles.numInput, { color: theme.text, borderColor: theme.border }]} value={wifiPort} onChangeText={setWifiPort} onBlur={() => app.updateSettings({ wifiPort: parseInt(wifiPort) || 80 })} keyboardType="numeric" />
        </SettingRow>
        <TouchableOpacity
          style={[styles.connectIpBtn, { backgroundColor: theme.accent }]}
          onPress={handleConnectByIp}
          disabled={app.connectionStatus === 'connecting' || !wifiIp}
        >
          <Text style={styles.connectIpBtnText}>
            {app.connectionStatus === 'connecting' ? 'Подключение...' : 'Подключиться'}
          </Text>
        </TouchableOpacity>
        <Text style={[styles.connectHint, { color: theme.textTertiary }]}>
          ESP8266: подключите телефон к Wi-Fi сети весов (AP: IP 192.168.4.1) или к общей сети (STA)
        </Text>
      </Section>

      <Section title="Взвешивание" theme={theme}>
        <SettingRow label="Единицы" theme={theme}>
          <View style={styles.toggleRow}>
            {(['kg', 't'] as const).map((u) => (
              <TouchableOpacity key={u} style={[styles.smallToggle, { backgroundColor: s.unit === u ? theme.accent : theme.border }]} onPress={() => app.updateSettings({ unit: u })}>
                <Text style={styles.smallToggleText}>{u === 'kg' ? 'кг' : 'т'}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </SettingRow>
        <SettingRow label="Допуск (кг)" theme={theme}>
          <TextInput style={[styles.numInput, { color: theme.text, borderColor: theme.border }]} value={stabilityDelta} onChangeText={setStabilityDelta} onBlur={() => app.updateSettings({ stabilityDelta: parseFloat(stabilityDelta) || 0.1 })} keyboardType="numeric" />
        </SettingRow>
        <SettingRow label="Время (с)" theme={theme}>
          <TextInput style={[styles.numInput, { color: theme.text, borderColor: theme.border }]} value={stabilityTime} onChangeText={setStabilityTime} onBlur={() => app.updateSettings({ stabilityTime: parseInt(stabilityTime) || 2 })} keyboardType="numeric" />
        </SettingRow>
        <SettingRow label="Интервал (с)" theme={theme}>
          <TextInput style={[styles.numInput, { color: theme.text, borderColor: theme.border }]} value={autoSaveInterval} onChangeText={setAutoSaveInterval} onBlur={() => app.updateSettings({ autoSaveInterval: parseInt(autoSaveInterval) || 5 })} keyboardType="numeric" />
        </SettingRow>
        <SettingRow label="Авто-сохранение" theme={theme}>
          <Switch value={s.autoSaveStable} onValueChange={(v) => app.updateSettings({ autoSaveStable: v })} trackColor={{ false: theme.border, true: theme.accent }} thumbColor={s.autoSaveStable ? theme.accent : '#FFFFFF'} />
        </SettingRow>
        <SettingRow label="Очищать поля" theme={theme}>
          <Switch value={s.autoClearFields} onValueChange={(v) => app.updateSettings({ autoClearFields: v })} trackColor={{ false: theme.border, true: theme.accent }} thumbColor={s.autoClearFields ? theme.accent : '#FFFFFF'} />
        </SettingRow>
      </Section>

      <Section title="Интерфейс" theme={theme}>
        <SettingRow label="Размер шрифта" theme={theme}>
          <View style={styles.toggleRow}>
            {(['small', 'medium', 'large'] as const).map((f) => (
              <TouchableOpacity key={f} style={[styles.smallToggle, { backgroundColor: s.fontSize === f ? theme.accent : theme.border }]} onPress={() => app.updateSettings({ fontSize: f })}>
                <Text style={styles.smallToggleText}>{f[0].toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </SettingRow>
        <SettingRow label="Вибрация" theme={theme}>
          <Switch value={s.vibrationEnabled} onValueChange={(v) => app.updateSettings({ vibrationEnabled: v })} trackColor={{ false: theme.border, true: theme.accent }} thumbColor={s.vibrationEnabled ? theme.accent : '#FFFFFF'} />
        </SettingRow>
        <SettingRow label="Звук" theme={theme}>
          <Switch value={s.soundEnabled} onValueChange={(v) => app.updateSettings({ soundEnabled: v })} trackColor={{ false: theme.border, true: theme.accent }} thumbColor={s.soundEnabled ? theme.accent : '#FFFFFF'} />
        </SettingRow>
      </Section>

      <Section title="Экспорт" theme={theme}>
        <SettingRow label="Подпись PDF" theme={theme}>
          <TextInput style={[styles.textInput, { color: theme.text, borderColor: theme.border }]} value={s.exportSignature} onChangeText={(v) => app.updateSettings({ exportSignature: v })} placeholder="Иванов И.И." placeholderTextColor={theme.textTertiary} />
        </SettingRow>
        <SettingRow label="Открывать после" theme={theme}>
          <Switch value={s.exportAutoOpen} onValueChange={(v) => app.updateSettings({ exportAutoOpen: v })} trackColor={{ false: theme.border, true: theme.accent }} thumbColor={s.exportAutoOpen ? theme.accent : '#FFFFFF'} />
        </SettingRow>
      </Section>

      <Section title="Данные" theme={theme}>
        <TouchableOpacity style={[styles.dangerBtn, { borderColor: theme.error + '30' }]} onPress={handleClearJournal}>
          <Text style={[styles.dangerBtnText, { color: theme.error }]}>Очистить журнал</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.dangerBtn, { borderColor: theme.error + '30' }]} onPress={handleReset}>
          <Text style={[styles.dangerBtnText, { color: theme.error }]}>Сбросить настройки</Text>
        </TouchableOpacity>
      </Section>

      <Section title="Лог" theme={theme}>
        <TouchableOpacity style={[styles.navBtn, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={() => navigation.navigate('Log')}>
          <Text style={[styles.navBtnText, { color: theme.text }]}>Открыть лог</Text>
          <Text style={{ color: theme.textTertiary, fontSize: 16 }}>{'\u2192'}</Text>
        </TouchableOpacity>
      </Section>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const Section: React.FC<{ title: string; theme: any; children: React.ReactNode }> = ({ title, theme, children }) => (
  <View style={styles.section}>
    <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
    {children}
  </View>
);

const SettingRow: React.FC<{ label: string; theme: any; children: React.ReactNode }> = ({ label, theme, children }) => (
  <View style={[styles.settingRow, { borderColor: theme.border }]}>
    <Text style={[styles.settingLabel, { color: theme.textSecondary }]}>{label}</Text>
    {children}
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20 },
  title: { fontSize: 32, fontWeight: '700', letterSpacing: -0.5, marginTop: 8, marginBottom: 16 },
  connectedBar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 20 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  connectedText: { flex: 1, fontSize: 14, fontWeight: '500' },
  disconnectBtn: { fontSize: 13, fontWeight: '600' },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 20, fontWeight: '700', marginBottom: 12 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  settingLabel: { fontSize: 16, flex: 1 },
  toggleRow: { flexDirection: 'row', gap: 4 },
  smallToggle: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6 },
  smallToggleText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  numInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 15, width: 64, textAlign: 'center' },
  wifiInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 15, width: 160 },
  textInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 15, width: 160 },
  devicesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  devicesCount: { fontSize: 13, fontWeight: '500' },
  scanBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  scanBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  connectIpBtn: { marginTop: 12, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  connectIpBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  connectHint: { fontSize: 12, marginTop: 8, lineHeight: 16 },
  emptyText: { fontSize: 14, fontStyle: 'italic', marginTop: 4 },
  deviceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 6 },
  deviceRowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  deviceName: { fontSize: 15, fontWeight: '600' },
  deviceId: { fontSize: 11, marginTop: 1 },
  deviceRowRight: { alignItems: 'flex-end', gap: 4 },
  rssiText: { fontSize: 11, fontWeight: '500' },
  connectBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6 },
  connectBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  dangerBtn: { paddingVertical: 12, borderRadius: 10, borderWidth: 1, alignItems: 'center', marginBottom: 6 },
  dangerBtnText: { fontSize: 15, fontWeight: '600' },
  navBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1 },
  navBtnText: { fontSize: 15, fontWeight: '600' },
});

