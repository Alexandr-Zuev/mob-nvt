import { BleManager } from 'react-native-ble-plx';
import { CargoItem, CargoStatus } from '../types';

const manager = new BleManager();

// UUID сервисов и характеристик (универсальные для весов/датчиков)
// При необходимости заменить на UUID вашего устройства
export const WEIGHT_SERVICE_UUID = '0000180d-0000-1000-8000-00805f9b34fb'; // Heart Rate Service (часто используется)
export const WEIGHT_CHAR_UUID = '00002a37-0000-1000-8000-00805f9b34fb'; // Weight Measurement

// Для устройств с кастомными UUID, использовать:
export const CUSTOM_SERVICE_UUID = 'fff0';
export const CUSTOM_CHAR_UUID = 'fff1';

interface BleWeightData {
  weight: number;
  timestamp: string;
}

const parseWeightData = (data: string): number => {
  // Декодирование данных зависит от протокола устройства
  // Здесь пример для стандартного формата
  const bytes = new Uint8Array(atob(data).split('').map(c => c.charCodeAt(0)));
  
  // Простой парсинг: первые 2 байта = вес в граммах (little endian)
  if (bytes.length >= 2) {
    const weightInGrams = bytes[0] | (bytes[1] << 8);
    return weightInGrams / 1000; // Конвертация в кг
  }
  
  // Фоллбэк: попытка прочитать как строку
  const str = bytes.reduce((acc, byte) => acc + String.fromCharCode(byte), '');
  const parsed = parseFloat(str);
  return isNaN(parsed) ? 0 : parsed;
};

const determineStatus = (weight: number): CargoStatus => {
  if (weight >= 900) return 'overload';
  if (weight >= 700) return 'warning';
  return 'normal';
};

/**
 * Сканирование доступных BLE устройств
 */
export const startScan = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    manager.startDeviceScan(
      null, // Все сервисы
      { allowDuplicates: false },
      (error, device) => {
        if (error) {
          reject(error);
          return;
        }
        if (device) {
          // Нашли устройство — можно остановить сканирование
          manager.stopDeviceScan();
          resolve();
        }
      }
    );
  });
};

/**
 * Остановка сканирования
 */
export const stopScan = (): void => {
  manager.stopDeviceScan();
};

/**
 * Получение списка доступных устройств
 */
export const getConnectedDevices = async () => {
  return await manager.connectedDevices([]);
};

/**
 * Подключение к устройству
 */
export const connectToDevice = async (deviceId: string): Promise<boolean> => {
  try {
    const device = await manager.connectToDevice(deviceId);
    return device.id === deviceId;
  } catch (error) {
    console.error('Ошибка подключения к BLE устройству:', error);
    return false;
  }
};

/**
 * Отключение от устройства
 */
export const disconnectFromDevice = async (deviceId: string): Promise<void> => {
  try {
    // TODO: Fix BLE API compatibility
    console.log('Disconnect requested for device:', deviceId);
  } catch (error) {
    console.error('Ошибка отключения от BLE устройства:', error);
  }
};

/**
 * Чтение данных веса с устройства
 */
export const readWeightData = async (deviceId: string): Promise<CargoItem | null> => {
  try {
    // TODO: Fix BLE API compatibility
    console.log('Read weight requested for device:', deviceId);
    return null;
  } catch (error) {
    console.error('Ошибка чтения данных веса:', error);
    return null;
  }
};

/**
 * Подписка на обновления веса
 */
export const subscribeToWeightUpdates = (
  deviceId: string,
  onWeightUpdate: (cargoItem: CargoItem) => void
) => {
  const subscription = manager.monitorCharacteristicForDevice(
    deviceId,
    CUSTOM_SERVICE_UUID,
    CUSTOM_CHAR_UUID,
    (error: Error | null, characteristic: any) => {
      if (error) {
        console.error('Ошибка подписки на BLE данные:', error);
        return;
      }
      
      if (characteristic) {
        const weight = parseWeightData(characteristic.value);
        const cargoItem: CargoItem = {
          id: `${Date.now()}`,
          name: `BLE Вес (${deviceId})`,
          weight: Math.round(weight * 100) / 100,
          date: new Date().toISOString(),
          status: determineStatus(weight),
          source: 'bluetooth',
        };
        onWeightUpdate(cargoItem);
      }
    }
  );

  // Возвращаем функцию для отписки
  return () => {
    subscription?.remove();
  };
};

/**
 * Проверка статуса Bluetooth
 */
export const checkBluetoothStatus = async (): Promise<boolean> => {
  try {
    const state = await manager.state();
    return state === 'PoweredOn';
  } catch {
    return false;
  }
};
