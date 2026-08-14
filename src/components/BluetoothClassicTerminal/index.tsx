import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Dimensions,
  View,
  ScrollView,
  Text,
  TextInput,
  PermissionsAndroid,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { BleManager as BleManagerPlx, Device as BleDevice } from 'react-native-ble-plx';
import { Buffer } from 'buffer';
import { BLE_SERVICE_UUID } from '../../constants/bleUuids';
import { CargoItem } from '../../types';

const CHAR_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';

// ═══════════════════════════════════════════════════════
//  Props
// ═══════════════════════════════════════════════════════

interface BLEDeviceListProps {
  /** Вызывается при получении данных веса */
  onWeightReceived?: (item: CargoItem) => void;
  /** Вызывается при подключении */
  onConnected?: (deviceId: string, deviceName: string) => void;
  /** Вызывается при отключении */
  onDisconnected?: () => void;
}

// ═══════════════════════════════════════════════════════
//  Component
// ═══════════════════════════════════════════════════════

export const BLEDeviceList: React.FC<BLEDeviceListProps> = ({
  onWeightReceived,
  onConnected,
  onDisconnected,
}) => {
  const [paired, setPaired] = useState<BleDevice[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<BleDevice | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [messageToSend, setMessageToSend] = useState('');
  const [receivedMessage, setReceivedMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const managerRef = useRef<BleManagerPlx | null>(null);
  const intervalIdRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scanSubscriptionRef = useRef<any>(null);
  const stateListenerRef = useRef<any>(null);

  // ═══════════════════════════════════════════════════════
  //  Инициализация при монтировании
  // ═══════════════════════════════════════════════════════

  useEffect(() => {
    initialize();
    return () => cleanup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initialize = async () => {
    managerRef.current = new BleManagerPlx();

    try {
      // Запрашиваем разрешения (Android)
      if (Platform.OS === 'android' && Platform.Version >= 23) {
        const result = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);

        const scanOk =
          result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
          PermissionsAndroid.RESULTS.GRANTED ||
          result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
            PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
        const connectOk =
          result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
          PermissionsAndroid.RESULTS.GRANTED ||
          result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
            PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
        const locationOk =
          result[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
          PermissionsAndroid.RESULTS.GRANTED ||
          result[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
            PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;

        if (!scanOk || !connectOk || !locationOk) {
          console.log('User refused permissions');
          setError(
            'Необходимы разрешения Bluetooth. Проверьте настройки приложения.'
          );
        }
      }

      // Подписываемся на изменение состояния Bluetooth
      stateListenerRef.current = managerRef.current.onStateChange((state) => {
        console.log(`BLE state: ${state}`);
        if (state === 'PoweredOn' && !isScanning) {
          startScan();
        }
      }, true);
    } catch (err) {
      console.error('Initialization error:', err);
      setError('Ошибка инициализации BLE');
    }
  };

  const cleanup = () => {
    if (intervalIdRef.current) {
      clearInterval(intervalIdRef.current);
    }
    if (scanSubscriptionRef.current?.remove) {
      scanSubscriptionRef.current.remove();
    }
    if (stateListenerRef.current?.remove) {
      stateListenerRef.current.remove();
    }
    if (managerRef.current) {
      managerRef.current.destroy();
    }
  };

  // ═══════════════════════════════════════════════════════
  //  Discovery / Scan
  // ═══════════════════════════════════════════════════════

  const startScan = () => {
    if (isScanning) return;

    setIsScanning(true);
    setPaired([]);

    scanSubscriptionRef.current = managerRef.current?.startDeviceScan(
      [BLE_SERVICE_UUID],
      null,
      (error, device) => {
        if (error) {
          console.error('Scan error:', error);
          setError('Ошибка сканирования: ' + error.message);
          setIsScanning(false);
          return;
        }

        if (device) {
          setPaired((prev) => {
            const exists = prev.find((d) => d.id === device!.id);
            if (!exists) {
              return [...prev, device!];
            }
            return prev;
          });
        }
      }
    );

    // Останавливаем сканирование через 5 секунд
    setTimeout(async () => {
      try {
        managerRef.current?.stopDeviceScan();
        setIsScanning(false);
        if (scanSubscriptionRef.current?.remove) {
          scanSubscriptionRef.current.remove();
          scanSubscriptionRef.current = null;
        }
        console.log('scan stopped');
      } catch {}
    }, 5000);
  };

  // ═══════════════════════════════════════════════════════
  //  Connect / Disconnect
  // ═══════════════════════════════════════════════════════

  const connectToDevice = async (device: BleDevice) => {
    try {
      setError(null);
      const connectedDevice = await managerRef.current?.connectToDevice(device.id);

      if (!connectedDevice) {
        setError('Ошибка подключения: устройство не возвращено');
        return;
      }

      const discoveredDevice = await connectedDevice.discoverAllServicesAndCharacteristics();

      if (!discoveredDevice) {
        setError('Ошибка подключения: не удалось открыть сервисы');
        return;
      }

      setSelectedDevice(discoveredDevice);
      setIsConnected(true);
      onConnected?.(device.id, device.name || device.id);

      startPeriodicRead(discoveredDevice.id);
    } catch (error) {
      console.error('Connection error:', error);
      setError('Ошибка подключения: ' + (error as Error).message);
    }
  };

  const disconnectFromDevice = async (device: BleDevice) => {
    try {
      await managerRef.current?.cancelDeviceConnection(device.id);
      console.log('Disconnected from ' + (device.name || device.id));

      setSelectedDevice(null);
      setIsConnected(false);
      setReceivedMessage('');

      if (intervalIdRef.current) {
        clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }

      onDisconnected?.();
    } catch (error) {
      console.error('Disconnect error:', error);
      setError('Ошибка отключения: ' + (error as Error).message);
    }
  };

  // ═══════════════════════════════════════════════════════
  //  Read / Write
  // ═══════════════════════════════════════════════════════

  const readData = async () => {
    const device = selectedDevice as BleDevice & { id: string };
    if (!device || !isConnected) return;

    try {
      const deviceAny = device as any;
      const services = deviceAny.services;
      if (!services) {
        setError('Нет данных о сервисах устройства');
        return;
      }

      let characteristic: any = null;
      for (const service of services) {
        if (service.uuid === BLE_SERVICE_UUID) {
          const chars = service.characteristics || [];
          characteristic = chars.find((c: any) => c.uuid === CHAR_UUID);
          if (characteristic) break;
        }
      }

      if (!characteristic) {
        setError('Характеристика не найдена');
        return;
      }

      const readData = await characteristic.read();
      console.log('Read:', readData);

      const decoded = readData?.value
        ? Buffer.from(readData.value).toString('utf8')
        : '';

      if (receivedMessage.length > 300) {
        setReceivedMessage('');
      }
      setReceivedMessage((prev) => prev + decoded + '\n');

      const weight = parseFloat(decoded);
      if (!isNaN(weight) && weight > 0) {
        const cargoItem: CargoItem = {
          id: `${Date.now()}-ble`,
          name: `BLE Вес (${device.name || 'Unknown'})`,
          weight,
          date: new Date().toISOString(),
          status: weight >= 900 ? 'overload' : weight >= 700 ? 'warning' : 'normal',
          source: 'bluetooth',
        };
        onWeightReceived?.(cargoItem);
      }
    } catch (error) {
      console.error('Error reading message:', error);
      setError('Ошибка чтения: ' + (error as Error).message);
    }
  };

  const sendMessage = async () => {
    const device = selectedDevice as BleDevice & { id: string };
    if (!device || !isConnected) return;

    try {
      const deviceAny = device as any;
      const services = deviceAny.services;

      let characteristic: any = null;
      for (const service of services) {
        if (service.uuid === BLE_SERVICE_UUID) {
          const chars = service.characteristics || [];
          characteristic = chars.find((c: any) => c.uuid === CHAR_UUID);
          if (characteristic) break;
        }
      }

      if (!characteristic) {
        setError('Характеристика не найдена');
        return;
      }

      const buffer = Buffer.from(messageToSend);
      await characteristic.writeWithResponse(buffer.toJSON().data);
      console.log('Write:', buffer.toJSON().data);
      setMessageToSend('');
    } catch (error) {
      console.error('Error sending message:', error);
      setError('Ошибка отправки: ' + (error as Error).message);
    }
  };

  const startPeriodicRead = (deviceId: string) => {
    if (intervalIdRef.current) {
      clearInterval(intervalIdRef.current);
    }

    intervalIdRef.current = setInterval(() => {
      readData().catch(() => {});
    }, 1000);
  };

  // ═══════════════════════════════════════════════════════
  //  Render
  // ═══════════════════════════════════════════════════════

  return (
    <View style={styles.mainBody}>
      {/* Заголовок */}
      <Text style={styles.title}>BLE Terminal</Text>

      <ScrollView style={styles.scroll}>
        {/* Ошибка */}
        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* НЕ ПОДКЛЮЧЁН — показываем список устройств */}
        {!isConnected && (
          <>
            {/* Кнопка сканирования */}
            <TouchableOpacity
              onPress={startScan}
              disabled={isScanning}
              style={[styles.scanBtn, isScanning && styles.scanBtnDisabled]}
            >
              <Text style={styles.scanBtnText}>
                {isScanning ? 'Scanning...' : 'SCAN'}
              </Text>
            </TouchableOpacity>

            {/* Список спаренных устройств */}
            <Text style={styles.sectionTitle}>Paired Devices:</Text>

            {paired.length === 0 ? (
              <Text style={styles.noDevicesText}>Нет спаренных устройств</Text>
            ) : (
              paired.map((pair, i) => (
                <View key={i} style={styles.deviceRow}>
                  <View style={styles.deviceInfo}>
                    <Text style={styles.deviceName}>
                      {pair.name || 'Unnamed Device'}
                    </Text>
                    <Text style={styles.deviceId}>
                      {pair.id}, rssi: {pair.rssi || '—'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      isConnected
                        ? disconnectFromDevice(pair)
                        : connectToDevice(pair)
                    }
                    style={styles.connectBtn}
                  >
                    <Text style={styles.connectBtnText}>
                      {isConnected ? 'Disconnect' : 'Connect'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </>
        )}

        {/* ПОДКЛЮЧЁН — показываем терминал */}
        {selectedDevice && isConnected && (
          <>
            <View style={styles.deviceRow}>
              <View style={styles.deviceInfo}>
                <Text style={styles.deviceName}>
                  {(selectedDevice as any).name || 'Unnamed Device'}
                </Text>
                <Text style={styles.deviceId}>
                  {(selectedDevice as any).id}, rssi: —
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => disconnectFromDevice(selectedDevice as any)}
                style={[styles.connectBtn, { backgroundColor: '#f44336' }]}
              >
                <Text style={styles.connectBtnText}>Disconnect</Text>
              </TouchableOpacity>
            </View>

            {/* Отправка сообщения */}
            <View style={styles.inputRow}>
              <TextInput
                style={styles.textInput}
                placeholder="Enter a message"
                value={messageToSend}
                onChangeText={setMessageToSend}
              />
              <TouchableOpacity onPress={sendMessage} style={styles.sendBtn}>
                <Text style={styles.sendBtnText}>SEND</Text>
              </TouchableOpacity>
            </View>

            {/* Чтение данных */}
            <View style={styles.readRow}>
              <Text style={styles.readLabel}>Received Message:</Text>
              <TouchableOpacity onPress={readData} style={styles.readBtn}>
                <Text style={styles.readBtnText}>READ</Text>
              </TouchableOpacity>
            </View>

            {/* Поле полученных данных */}
            <TextInput
              editable={false}
              multiline
              numberOfLines={20}
              maxLength={300}
              style={styles.receivedText}
              value={receivedMessage}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
};

// ═══════════════════════════════════════════════════════
//  Styles
// ═══════════════════════════════════════════════════════

const windowHeight = Dimensions.get('window').height;

const styles = StyleSheet.create({
  mainBody: {
    flex: 1,
    justifyContent: 'center',
    height: windowHeight,
    ...Platform.select({
      ios: {
        fontFamily: 'Arial',
      },
      android: {
        fontFamily: 'Roboto',
      },
    }),
  },
  title: {
    fontSize: 30,
    textAlign: 'center',
    borderBottomWidth: 1,
    padding: 16,
    fontWeight: 'bold',
  },
  scroll: {
    flex: 1,
  },
  errorBanner: {
    margin: 12,
    padding: 10,
    backgroundColor: '#ffebee',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  errorText: {
    color: '#c62828',
    fontSize: 13,
  },
  scanBtn: {
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 15,
    margin: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  scanBtnDisabled: {
    backgroundColor: '#90CAF9',
  },
  scanBtnText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 6,
  },
  noDevicesText: {
    textAlign: 'center',
    marginTop: 10,
    fontStyle: 'italic',
    color: '#999',
    paddingHorizontal: 12,
  },
  deviceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    marginHorizontal: 12,
  },
  deviceInfo: {
    flex: 1,
    marginRight: 10,
  },
  deviceName: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  deviceId: {
    fontSize: 10,
    color: '#666',
    marginTop: 2,
  },
  connectBtn: {
    backgroundColor: '#2196F3',
    padding: 10,
    borderRadius: 10,
    paddingHorizontal: 16,
  },
  connectBtnText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
    textAlign: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    margin: 10,
  },
  textInput: {
    backgroundColor: '#888888',
    margin: 2,
    borderRadius: 15,
    flex: 3,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: 'white',
    fontSize: 14,
  },
  sendBtn: {
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 15,
    margin: 2,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  sendBtnText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
    textAlign: 'center',
  },
  readRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    margin: 10,
    paddingHorizontal: 12,
  },
  readLabel: {
    textAlignVertical: 'center',
    fontSize: 14,
    fontWeight: '500',
  },
  readBtn: {
    backgroundColor: '#4CAF50',
    padding: 10,
    borderRadius: 10,
    paddingHorizontal: 16,
  },
  readBtnText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
    textAlign: 'center',
  },
  receivedText: {
    backgroundColor: '#333333',
    margin: 10,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    textAlignVertical: 'top',
    padding: 10,
    color: '#00ff00',
    fontSize: 13,
    fontFamily: 'monospace',
  },
});

export default BLEDeviceList;
