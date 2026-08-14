import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../../store/AppContext';
import { getTheme } from '../../theme';
import { ScaleDevice } from '../../domain/entities/ScaleDevice';

export const BluetoothDeviceListScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const app = useApp();
  const theme = getTheme(app.isDark);

  const [refreshing, setRefreshing] = useState(false);

  // Используем availableDevices из store
  const devices = app.availableDevices;
  const isScanning = app.isScanning;
  const connectedDeviceId = app.connectedDevice?.id ?? null;
  const connectionStatus = app.connectionStatus;
  const bleError = app.lastError;

  // Подключение к устройству
  const handleConnect = useCallback(
    async (device: ScaleDevice) => {
      await app.connectDevice(device);
    },
    [app]
  );

  // Отключение от устройства
  const handleDisconnect = useCallback(async () => {
    await app.disconnectDevice();
  }, [app]);

  // Pull-to-refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await app.disconnectDevice();
    await app.scanDevices();
    setTimeout(() => setRefreshing(false), 5000);
  }, [app]);

  // Проверка подключено ли устройство
  const isConnected = (id: string) => connectedDeviceId === id;

  // Цвет RSSI
  const rssiColor = (rssi?: number) => {
    if (!rssi) return theme.textTertiary;
    if (rssi > -60) return theme.success;
    if (rssi > -80) return theme.warning;
    return theme.error;
  };

  // Рендер элемента списка
  const renderDeviceItem = ({ item }: { item: ScaleDevice }) => (
    <TouchableOpacity
      style={[
        styles.deviceCard,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          opacity: isConnected(item.id) ? 0.6 : 1,
        },
      ]}
      onPress={() => !isConnected(item.id) && handleConnect(item)}
      disabled={isConnected(item.id)}
      activeOpacity={0.7}
    >
      <View style={styles.deviceInfo}>
        <Text style={[styles.deviceName, { color: theme.text }]} numberOfLines={1}>
          {item.name || 'Unnamed Device'}
        </Text>
        <Text style={[styles.deviceId, { color: theme.textTertiary }]} numberOfLines={1}>
          {item.id}
        </Text>
        {item.rssi !== null && (
          <Text style={[styles.rssiText, { color: rssiColor(item.rssi ?? undefined) }]}>
            Signal: {item.rssi} dBm
          </Text>
        )}
      </View>
      <View style={styles.deviceActions}>
        {isConnected(item.id) ? (
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnConnected]}
            onPress={handleDisconnect}
          >
            <Text style={styles.actionBtnText}>Откл</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnConnect]}
            onPress={() => handleConnect(item)}
          >
            <Text style={styles.actionBtnText}>Подкл</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );

  const scrollBottomPadding = 20 + Math.max(0, insets.bottom - 20);

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={[styles.backText, { color: theme.accent }]}>← Назад</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          Подключение устройства
        </Text>
        <TouchableOpacity
          onPress={() => app.scanDevices()}
          disabled={isScanning}
          style={[styles.scanBtn, { backgroundColor: isScanning ? theme.border : theme.accent }]}
        >
          <Text style={styles.scanBtnText}>
            {isScanning ? '...' : 'Поиск'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Ошибка Bluetooth */}
      {bleError && (
        <View style={[styles.errorBanner, { backgroundColor: theme.error + '15', borderColor: theme.error + '30', margin: 12, padding: 12, borderRadius: 10, borderWidth: 1 }]}>
          <Text style={[styles.errorBannerText, { color: theme.error }]} numberOfLines={3}>
            ⚠️ {bleError}
          </Text>
          <TouchableOpacity
            style={styles.clearErrorBtn}
            onPress={() => app.clearError?.()}
          >
            <Text style={[styles.clearErrorText, { color: theme.textSecondary }]}>✕</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Индикатор сканирования */}
      {isScanning && devices.length === 0 && (
        <View style={styles.scanningContainer}>
          <ActivityIndicator size="large" color={theme.accent} />
          <Text style={[styles.scanningText, { color: theme.textSecondary }]}>
            Поиск устройств...
          </Text>
        </View>
      )}

      {/* Список устройств */}
      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        renderItem={renderDeviceItem}
        contentContainerStyle={[styles.listContent, { paddingBottom: scrollBottomPadding }]}
        ListEmptyComponent={
          !isScanning && devices.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: theme.textTertiary }]}>
                Устройства не найдены
              </Text>
              <Text style={[styles.emptySubtext, { color: theme.textTertiary }]}>
                Нажмите "Поиск" для сканирования Bluetooth устройств
              </Text>
            </View>
          ) : null
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
      />

      {/* Панель подключенного устройства */}
      {connectedDeviceId && (
        <View
          style={[
            styles.connectedPanel,
            { backgroundColor: theme.surface, borderColor: theme.success },
          ]}
        >
          <View style={styles.connectedIndicator}>
            <View style={[styles.connectedDot, { backgroundColor: theme.success }]} />
            <Text style={[styles.connectedText, { color: theme.text }]}>
              Подключено: {app.connectedDevice?.name || 'Весы'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.disconnectBtn, { backgroundColor: theme.error }]}
            onPress={handleDisconnect}
          >
            <Text style={styles.disconnectBtnText}>Отключить</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  backBtn: {
    padding: 8,
  },
  backText: {
    fontSize: 15,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  scanBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  scanBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  scanningContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  scanningText: {
    marginTop: 12,
    fontSize: 15,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  clearErrorBtn: {
    padding: 4,
    minWidth: 24,
    alignItems: 'center',
  },
  clearErrorText: {
    fontSize: 16,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 12,
  },
  deviceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  deviceInfo: {
    flex: 1,
    marginRight: 12,
  },
  deviceName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  deviceId: {
    fontSize: 11,
    fontFamily: 'monospace',
  },
  rssiText: {
    fontSize: 11,
    marginTop: 2,
  },
  deviceActions: {
    minWidth: 64,
    alignItems: 'center',
  },
  actionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionBtnConnect: {
    backgroundColor: '#2196F3',
  },
  actionBtnConnected: {
    backgroundColor: '#f44336',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  connectedPanel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    margin: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  connectedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  connectedDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  connectedText: {
    fontSize: 15,
    fontWeight: '600',
  },
  disconnectBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  disconnectBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
