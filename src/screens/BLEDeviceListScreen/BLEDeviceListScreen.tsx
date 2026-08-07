import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  TextInput,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../../store/AppContext';
import { getTheme } from '../../theme';

import { BLE_SERVICE_UUID, BLE_CHAR_UUID } from '../../constants/bleUuids';
import { requestBlePermissions } from '../../utils/blePermissions';

// UUID сервиса и характеристики (как в Aranacorp ESP32) - используем общие константы
const SERVICE_UUID = BLE_SERVICE_UUID;
const CHAR_UUID = BLE_CHAR_UUID;

// Тип для устройства (совпадает с Peripheral из react-native-ble-manager)
interface BleDevice {
  id: string;
  name: string | null;
  rssi: number | null;
  advertising?: Record<string, any>;
}

// Mock-данные для тестирования без нативного модуля (используют правильный UUID префикс c5c9...)
const MOCK_DEVICES: BleDevice[] = [
  { id: '4fafc201-1fb5-459e-8fcc-c5c9b2c72085', name: 'Aranacorp Scale 01', rssi: -52 },
  { id: 'beb5483e-36a1-44be-a092-e5de12524e0a', name: 'Aranacorp Scale 02', rssi: -67 },
  { id: '00000000-0000-0000-0000-000000000000', name: 'BLE Scale Test', rssi: -45 },
];

export const BLEDeviceListScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const app = useApp();
  const theme = getTheme(app.isDark);

  const [devices, setDevices] = useState<BleDevice[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasNativeBle, setHasNativeBle] = useState(false);
  const isScanningRef = useRef(false);
  
  // Terminal data
  const [terminalOutput, setTerminalOutput] = useState<string[]>([]);
  const terminalRef = useRef<ScrollView>(null);

  // Проверяем доступность нативного модуля
  useEffect(() => {
    const checkNative = () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const BleManagerModule = require('react-native-ble-manager');
        if (BleManagerModule && BleManagerModule.default) {
          setHasNativeBle(true);
          initAndScan(BleManagerModule.default);
        } else {
          setHasNativeBle(false);
          setDevices(MOCK_DEVICES);
        }
      } catch {
        setHasNativeBle(false);
        setDevices(MOCK_DEVICES);
      }
    };
    checkNative();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initAndScan = async (BleManager: any) => {
    // Запрашиваем все BLE-разрешения (результат проверяем)
    const hasPermissions = await requestBlePermissions();
    if (!hasPermissions) {
      setError('Разрешения Bluetooth не предоставлены. Сканирование невозможно.');
      return;
    }

    try {
      await BleManager.start({ showAlert: false });

      if (!isScanningRef.current) await startScan(BleManager);
    } catch (err: any) {
      if (!isScanningRef.current) setError('Ошибка инициализации: ' + err.message);
    }
  };

  const startScan = async (BleManager: any) => {
    try {
      setDevices([]);
      await BleManager.scan({});
      setIsScanning(true);
      isScanningRef.current = true;

      const { NativeEventEmitter } = require('react-native');
      const emitter = new NativeEventEmitter(BleManager as any);
      emitter.addListener(
        'BleManagerDiscoverPeripheral',
        (data: any) => {
          const peripheral: BleDevice = data.peripheral || data;
          setDevices((prev) => {
            const exists = prev.find((d) => d.id === peripheral.id);
            if (exists) {
              return prev.map((d) =>
                d.id === peripheral.id ? { ...d, rssi: peripheral.rssi ?? d.rssi } : d
              );
            }
            return [...prev, peripheral];
          });
        }
      );
    } catch (err: any) {
      setError('Ошибка сканирования: ' + err.message);
    }
  };

  const stopScanning = async () => {
    isScanningRef.current = false;
    if (hasNativeBle) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const BleManagerModule = require('react-native-ble-manager');
        if (BleManagerModule && BleManagerModule.default) {
          await BleManagerModule.default.stopScan();
        }
      } catch {}
    }
    setIsScanning(false);
  };

  const handleConnect = async (device: BleDevice) => {
    try {
      if (app.connectedDevice && app.connectedDevice.id !== device.id) {
        await app.disconnectDevice();
      }

      await app.connectDevice({
        id: device.id,
        name: device.name || 'Unnamed Device',
        type: 'ble',
        rssi: device.rssi ?? undefined,
        isConnected: false,
        isFavorite: false,
      });

      setDevices((prev) =>
        prev.map((d) =>
          d.id === device.id ? { ...d, name: app.connectedDevice?.name || d.name } : d
        )
      );
    } catch (err: any) {
      setError('Ошибка подключения: ' + err.message);
    }
  };

  const handleDisconnect = async () => {
    try {
      await app.disconnectDevice();
    } catch (err: any) {
      setError('Ошибка отключения: ' + err.message);
    }
  };

  const isConnected = (id: string) => app.connectedDevice?.id === id;

  const rssiColor = (rssi?: number) => {
    if (!rssi) return theme.textTertiary;
    if (rssi > -60) return theme.success;
    if (rssi > -80) return theme.warning;
    return theme.error;
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={[styles.backText, { color: theme.accent }]}>← Назад</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Выберите устройство</Text>
        <TouchableOpacity onPress={async () => {
          if (hasNativeBle) {
            try {
              // eslint-disable-next-line @typescript-eslint/no-var-requires
              const BleManagerModule = require('react-native-ble-manager');
              setDevices([]);
              await BleManagerModule.default.scan({});
              setIsScanning(true);
              isScanningRef.current = true;
            } catch {}
          } else {
            setDevices(MOCK_DEVICES);
          }
        }} disabled={isScanning} style={[styles.scanBtn, isScanning && styles.scanBtnDisabled]}>
          <Text style={styles.scanBtnText}>
            {isScanning ? '...' : 'Обновить'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Инфо о режиме */}
      <View style={[styles.modeBanner, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.modeText, { color: theme.textSecondary }]}>
          {hasNativeBle ? '📡 Реальное BLE-сканирование' : '🔧 Режим эмуляции (Expo Go)'}
        </Text>
      </View>

      {/* Ошибка */}
      {error && (
        <View style={[styles.errorBanner, { backgroundColor: theme.error + '15' }]}>
          <Text style={[styles.errorText, { color: theme.error }]}>{error}</Text>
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
      <ScrollView style={styles.deviceList}>
        {devices.length === 0 && !isScanning ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: theme.textTertiary }]}>
              Устройства не найдены. Нажмите "Обновить" для повторного поиска.
            </Text>
          </View>
        ) : (
          devices.map((device) => (
            <View key={device.id} style={[styles.deviceRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.deviceInfo}>
                <Text style={[styles.deviceName, { color: theme.text }]} numberOfLines={1}>
                  {device.name || 'Unnamed Device'}
                </Text>
                <Text style={[styles.deviceId, { color: theme.textTertiary }]} numberOfLines={1}>
                  {device.id}
                </Text>
                {device.rssi !== null && (
                  <Text style={[styles.rssiText, { color: rssiColor(device.rssi ?? undefined) }]}>
                    Signal: {device.rssi} dBm
                  </Text>
                )}
              </View>
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  isConnected(device.id) ? styles.actionBtnConnected : styles.actionBtnConnect,
                ]}
                onPress={() =>
                  isConnected(device.id)
                    ? handleDisconnect()
                    : handleConnect(device)
                }
              >
                <Text style={[styles.actionBtnText, isConnected(device.id) && styles.actionBtnTextConnected]}>
                  {isConnected(device.id) ? 'Откл' : 'Подкл'}
                </Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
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
    backgroundColor: '#2196F3',
  },
  scanBtnDisabled: {
    backgroundColor: '#90CAF9',
  },
  scanBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  modeBanner: {
    margin: 12,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  modeText: {
    fontSize: 13,
    fontWeight: '500',
  },
  errorBanner: {
    margin: 12,
    padding: 10,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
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
  deviceList: {
    flex: 1,
    paddingHorizontal: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  deviceRow: {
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
  actionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 64,
    alignItems: 'center',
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
  actionBtnTextConnected: {
    color: '#FFFFFF',
  },
});
