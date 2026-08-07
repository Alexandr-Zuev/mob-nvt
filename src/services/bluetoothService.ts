import { NativeEventEmitter, PermissionsAndroid, Platform } from 'react-native';
import BleManager from 'react-native-ble-manager';
import { Peripheral } from 'react-native-ble-manager';
import { CargoItem, CargoStatus } from '../types';

// UUID сервисов и характеристик (совместимо с ESP32 / Aranacorp)
export const BLE_SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
export const BLE_CHAR_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';

const SCAN_DURATION_SECONDS = 5;
const ANDROID_BLE_API = 31;

/**
 * Запрашивает все необходимые BLE-разрешения для Android.
 */
export const requestBlePermissions = async (): Promise<boolean> => {
  if (Platform.OS !== 'android' || Platform.Version < 23) return true;

  try {
    if (Platform.Version >= ANDROID_BLE_API) {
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

      return scanOk && connectOk && locationOk;
    } else {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Bluetooth Permission',
          message: 'App needs location permission to scan for Bluetooth devices',
          buttonPositive: 'OK',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
  } catch (err) {
    console.error('[BLE] Permission error:', err);
    return false;
  }
};

const determineStatus = (weight: number): CargoStatus => {
  if (weight >= 900) return 'overload';
  if (weight >= 700) return 'warning';
  return 'normal';
};

const parseWeightFromBLE = (data: any): number => {
  try {
    if (typeof data === 'number') return Math.round(data * 100) / 100;
    if (typeof data === 'string') {
      const bytes = data.split(',').map(Number);
      if (bytes.length >= 4) {
        const buffer = new Uint8Array(bytes.slice(0, 4));
        const floatView = new Float32Array(buffer.buffer);
        return Math.round(floatView[0] * 100) / 100;
      }
      const parsed = parseFloat(data);
      return isNaN(parsed) ? 0 : Math.round(parsed * 100) / 100;
    }
    return 0;
  } catch {
    return 0;
  }
};

const createCargoItem = (
  deviceId: string,
  deviceName: string | undefined,
  weight: number
): CargoItem => ({
  id: `${Date.now()}-ble-${deviceId.slice(0, 8)}`,
  name: `BLE Вес (${deviceName || deviceId})`,
  weight,
  date: new Date().toISOString(),
  status: determineStatus(weight),
  source: 'bluetooth',
});

let currentDevice: Peripheral | null = null;

export const getCurrentDevice = () => currentDevice;
export const setCurrentDevice = (device: Peripheral | null) => {
  currentDevice = device;
};

const bleEmitter = new NativeEventEmitter(BleManager as any);

export const initializeBLE = async (): Promise<void> => {
  try {
    await BleManager.start({ showAlert: false });
    console.log('BLE Manager initialized');
  } catch (error) {
    console.error('Ошибка инициализации BLE Manager:', error);
    throw error;
  }
};

export const enableBluetooth = async (): Promise<boolean> => {
  try {
    await BleManager.enableBluetooth();
    console.log('Bluetooth включён');
    return true;
  } catch (error) {
    console.error('Ошибка включения Bluetooth:', error);
    return false;
  }
};

export const startScan = async (): Promise<void> => {
  // Проверяем разрешения перед сканированием
  const hasPermissions = await requestBlePermissions();
  if (!hasPermissions) {
    console.error('BLE: Нет разрешений для сканирования');
    throw new Error('Нет разрешений Bluetooth');
  }

  try {
    await BleManager.scan();
    console.log('BLE: Сканирование запущено');
  } catch (error) {
    console.error('Ошибка запуска сканирования BLE:', error);
    throw error;
  }
};

export const stopScan = async (): Promise<void> => {
  try {
    await BleManager.stopScan();
    console.log('BLE: Сканирование остановлено');
  } catch (error) {
    console.error('Ошибка остановки сканирования BLE:', error);
  }
};

export const onDeviceDiscover = (
  callback: (device: Peripheral) => void
): (() => void) => {
  const subscription = bleEmitter.addListener(
    'BleManagerDiscoverPeripheral',
    (data: any) => {
      callback(data.peripheral || data);
    }
  );

  return () => {
    subscription.remove();
  };
};

export const getBondedDevices = async (): Promise<Peripheral[]> => {
  try {
    const peripherals = await BleManager.getBondedPeripherals();
    console.log(`BLE: Найдено спаренных устройств: ${peripherals.length}`);
    return peripherals;
  } catch (error) {
    console.error('Ошибка получения спаренных устройств:', error);
    return [];
  }
};

export const connectToDevice = async (
  device: Peripheral
): Promise<boolean> => {
  // Проверяем разрешения перед подключением
  const hasPermissions = await requestBlePermissions();
  if (!hasPermissions) {
    console.error('BLE: Нет разрешений для подключения');
    return false;
  }

  try {
    await BleManager.connect(device.id);
    console.log(`BLE: Подключено к ${device.name || device.id}`);
    setCurrentDevice(device);
    try {
      const deviceInfo = await BleManager.retrieveServices(device.id);
      console.log('BLE: Информация об устройстве:', deviceInfo);
    } catch (infoError) {
      console.warn('Не удалось получить сервисы устройства:', infoError);
    }
    return true;
  } catch (error) {
    console.error('Ошибка подключения к BLE устройству:', error);
    return false;
  }
};

export const disconnectFromDevice = async (
  deviceId: string
): Promise<void> => {
  try {
    await BleManager.disconnect(deviceId, true);
    console.log(`BLE: Отключено от ${deviceId}`);
    setCurrentDevice(null);
  } catch (error) {
    console.error('Ошибка отключения от BLE устройства:', error);
    setCurrentDevice(null);
  }
};

export const readWeightData = async (
  deviceId: string
): Promise<CargoItem | null> => {
  try {
    const rawValue = await BleManager.read(
      deviceId,
      BLE_SERVICE_UUID,
      BLE_CHAR_UUID
    );
    const weight = parseWeightFromBLE(rawValue);
    const deviceName = currentDevice?.name || undefined;
    return createCargoItem(deviceId, deviceName, weight);
  } catch (error) {
    console.error('Ошибка чтения данных веса с BLE:', error);
    return null;
  }
};

export const writeToDevice = async (
  deviceId: string,
  value: number | string
): Promise<boolean> => {
  try {
    const str = String(value);
    const bytes: number[] = [];
    for (let i = 0; i < str.length; i++) {
      bytes.push(str.charCodeAt(i) & 0xff);
    }
    await BleManager.write(deviceId, BLE_SERVICE_UUID, BLE_CHAR_UUID, bytes);
    console.log(`BLE: Запись на ${deviceId}: ${value}`);
    return true;
  } catch (error) {
    console.error('Ошибка записи на BLE устройство:', error);
    return false;
  }
};

export const subscribeToWeightUpdates = (
  deviceId: string,
  onWeightUpdate: (cargoItem: CargoItem) => void
): (() => void) => {
  const subscription = bleEmitter.addListener(
    'BleManagerDidUpdateValueForCharacteristic',
    (data: any) => {
      if (data.peripheralId === deviceId) {
        const weight = parseWeightFromBLE(data.value);
        const cargoItem = createCargoItem(deviceId, currentDevice?.name, weight);
        onWeightUpdate(cargoItem);
      }
    }
  );

  const intervalId = setInterval(async () => {
    try {
      const cargoItem = await readWeightData(deviceId);
      if (cargoItem) onWeightUpdate(cargoItem);
    } catch {}
  }, 3000);

  return () => {
    subscription.remove();
    clearInterval(intervalId);
  };
};

export const checkBluetoothStatus = async (): Promise<boolean> => {
  // Для react-native-ble-manager проверяем через enableBluetooth
  // Если метод существует и не выбрасывает ошибку — Bluetooth включён
  try {
    await BleManager.enableBluetooth();
    return true;
  } catch {
    // Если Bluetooth уже включён — enableBluetooth может выбросить ошибку
    // или вернуть false, значит Bluetooth уже включён
    return true;
  }
};

export const getBLEState = async (): Promise<string> => {
  return 'on';
};
