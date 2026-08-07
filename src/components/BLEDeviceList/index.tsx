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
  Alert,
  NativeEventEmitter,
} from 'react-native';
import BleManager, { Peripheral } from 'react-native-ble-manager';
import { Buffer } from 'buffer';

import { CargoItem } from '../../types';

const SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
const CHAR_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';
const bleEmitter = new NativeEventEmitter(BleManager as any);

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
  const [paired, setPaired] = useState<Peripheral[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<Peripheral>();
  const [isConnected, setIsConnected] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [messageToSend, setMessageToSend] = useState('');
  const [receivedMessage, setReceivedMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const intervalIdRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ═══════════════════════════════════════════════════════
  //  Инициализация при монтировании
  // ═══════════════════════════════════════════════════════

  useEffect(() => {
    initialize();
    return () => cleanup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initialize = async () => {
    try {
      // Включаем Bluetooth
      await checkBluetoothEnabled();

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
        } else {
          console.log('User accepted permissions');
        }
      }

      // Инициализируем BleManager
      await BleManager.start({ showAlert: false });
      console.log('BleManager initialized');

      // Проверяем состояние BLE
      const state = await BleManager.checkState();
      console.log(`current BLE state = '${state}'`);

      // Загружаем спаренные устройства
      await startDeviceDiscovery();
    } catch (err) {
      console.error('Initialization error:', err);
      setError('Ошибка инициализации BLE');
    }
  };

  const cleanup = () => {
    if (intervalIdRef.current) {
      clearInterval(intervalIdRef.current);
    }
  };

  // ═══════════════════════════════════════════════════════
  //  Bluetooth
  // ═══════════════════════════════════════════════════════

  const checkBluetoothEnabled = async () => {
    try {
      await BleManager.enableBluetooth();
      console.log('Bluetooth is turned on!');
    } catch (error) {
      console.error('BLE is not available on this device:', error);
    }
  };

  // ═══════════════════════════════════════════════════════
  //  Discovery / Scan
  // ═══════════════════════════════════════════════════════

  const startDeviceDiscovery = async () => {
    try {
      const bondedPeripheralsArray = await BleManager.getBondedPeripherals();
      console.log(
        'Bonded peripherals: ' + bondedPeripheralsArray.length
      );
      setPaired(bondedPeripheralsArray);
    } catch (error) {
      console.error('Error getting bonded peripherals:', error);
    }
  };

  const startScan = () => {
    if (!isScanning) {
      BleManager.scan()
        .then(() => {
          console.log('Scanning...');
          setIsScanning(true);

          // Подписываемся на найденные устройства
          const listener = bleEmitter.addListener(
            'BleManagerDiscoverPeripheral',
            (peripheral: any) => {
              console.log('Discovered:', peripheral);
              setPaired((prev) => {
                const exists = prev.find((d) => d.id === peripheral.id);
                if (!exists) {
                  return [...prev, peripheral.peripheral || peripheral];
                }
                return prev;
              });
            }
          );

          // Останавливаем сканирование через 5 секунд
          setTimeout(async () => {
            try {
              await BleManager.stopScan();
              setIsScanning(false);
              console.log('scan stopped');
              listener.remove();
            } catch {}
          }, 5000);
        })
        .catch((error) => {
          console.error('Scan error:', error);
          setError('Ошибка сканирования: ' + error);
        });
    }
  };

  // ═══════════════════════════════════════════════════════
  //  Connect / Disconnect
  // ═══════════════════════════════════════════════════════

  const connectToDevice = async (device: Peripheral) => {
    try {
      await BleManager.connect(device.id);
      console.log('Connected to ' + device.name);
      setSelectedDevice(device);
      setIsConnected(true);

      // Получаем информацию о сервисах
      const deviceInfo = await BleManager.retrieveServices(device.id);
      console.log('Device info:', deviceInfo);

      onConnected?.(device.id, device.name || device.id);

      // Запускаем периодическое чтение
      startPeriodicRead(device.id);
    } catch (error) {
      console.error('Connection error:', error);
      setError('Ошибка подключения: ' + error);
    }
  };

  const disconnectFromDevice = async (device: Peripheral) => {
    try {
      await BleManager.disconnect(device.id);
      console.log('Disconnected from ' + device.name);

      setSelectedDevice(undefined);
      setIsConnected(false);
      setReceivedMessage('');

      if (intervalIdRef.current) {
        clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }

      onDisconnected?.();
    } catch (error) {
      console.error('Disconnect error:', error);
      setError('Ошибка отключения: ' + error);
    }
  };

  // ═══════════════════════════════════════════════════════
  //  Read / Write
  // ═══════════════════════════════════════════════════════

  const readData = async () => {
    if (!selectedDevice || !isConnected) return;

    try {
      const readData = await BleManager.read(
        selectedDevice.id,
        SERVICE_UUID,
        CHAR_UUID
      );
      console.log('Read:', readData);

      // Конвертируем данные
      const message = Buffer.from(readData);
      const decoded = message.toString('utf8');

      // Очищаем если слишком длинно
      if (receivedMessage.length > 300) {
        setReceivedMessage('');
      }
      setReceivedMessage((prev) => prev + decoded + '\n');
      console.log('receivedMessage length', receivedMessage.length + decoded.length);

      // Если это вес — парсим и вызываем callback
      const weight = parseFloat(decoded);
      if (!isNaN(weight) && weight > 0) {
        const cargoItem: CargoItem = {
          id: `${Date.now()}-ble`,
          name: `BLE Вес (${selectedDevice.name || 'Unknown'})`,
          weight,
          date: new Date().toISOString(),
          status: weight >= 900 ? 'overload' : weight >= 700 ? 'warning' : 'normal',
          source: 'bluetooth',
        };
        onWeightReceived?.(cargoItem);
      }
    } catch (error) {
      console.error('Error reading message:', error);
      setError('Ошибка чтения: ' + error);
    }
  };

  const sendMessage = async () => {
    if (!selectedDevice || !isConnected) return;

    try {
      const buffer = Buffer.from(messageToSend);
      await BleManager.write(
        selectedDevice.id,
        SERVICE_UUID,
        CHAR_UUID,
        buffer.toJSON().data
      );
      console.log('Write:', buffer.toJSON().data);
      setMessageToSend('');
    } catch (error) {
      console.error('Error sending message:', error);
      setError('Ошибка отправки: ' + error);
    }
  };

  const startPeriodicRead = (deviceId: string) => {
    if (intervalIdRef.current) {
      clearInterval(intervalIdRef.current);
    }

    intervalIdRef.current = setInterval(() => {
      readData().catch(() => {});
    }, 1000); // Каждую секунду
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
            {/* Информация об устройстве */}
            <View style={styles.deviceRow}>
              <View style={styles.deviceInfo}>
                <Text style={styles.deviceName}>
                  {selectedDevice.name || 'Unnamed Device'}
                </Text>
                <Text style={styles.deviceId}>
                  {selectedDevice.id}, rssi: {selectedDevice.rssi || '—'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => disconnectFromDevice(selectedDevice)}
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
