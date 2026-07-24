import { CargoItem, WeightSummary, DataSourceType, CargoStatus } from '../types';
import { fetchCargoItems as fetchMockItems } from './mockApi';
import * as MockBluetoothService from '../services/mockBluetoothService';
import * as MockWifiService from '../services/mockWifiService';

// Используем мок-сервисы для тестирования
const useMockServices = true;

// Получение данных в зависимости от источника
export const fetchCargoItems = async (source: DataSourceType): Promise<CargoItem[]> => {
  switch (source) {
    case 'mock':
      return fetchMockItems();

    case 'bluetooth':
      const devices = await MockBluetoothService.getConnectedDevices();
      if (devices.length === 0) {
        throw new Error('Нет подключенных BLE устройств');
      }
      const data = await MockBluetoothService.readWeightData(devices[0].id);
      return data ? [data] : [];

    case 'wifi':
      await MockWifiService.connectToMqtt();
      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          MockWifiService.disconnectFromMqtt();
          resolve([]);
        }, 5000);

        MockWifiService.onWeightMessage((item) => {
          clearTimeout(timeout);
          MockWifiService.disconnectFromMqtt();
          resolve([item]);
        });
      });

    default:
      return fetchMockItems();
  }
};

// Подписка на обновления в реальном времени
export const subscribeToUpdates = (
  source: DataSourceType,
  callback: (item: CargoItem) => void
) => {
  switch (source) {
    case 'bluetooth':
      return MockBluetoothService.subscribeToWeightUpdates('ble-1', callback);

    case 'wifi':
      MockWifiService.connectToMqtt();
      MockWifiService.onWeightMessage(callback);
      return () => MockWifiService.disconnectFromMqtt();

    default:
      // Для mock данных симулируем обновления
      const interval = setInterval(() => {
        fetchMockItems().then(items => {
          if (items.length > 0) {
            callback(items[0]);
          }
        });
      }, 5000);
      return () => clearInterval(interval);
  }
};

// Расчет сводки по весу
export const calculateWeightSummary = (cargoItems: CargoItem[]): WeightSummary => {
  // Фоллбэк на пустой массив
  if (!cargoItems || cargoItems.length === 0) {
    return {
      totalWeight: 0,
      limit: 1000,
      percentage: 0,
      status: 'normal',
    };
  }

  const totalWeight = cargoItems.reduce((sum, item) => sum + item.weight, 0);
  const limit = 1000; // Default limit in kg
  const percentage = Math.min((totalWeight / limit) * 100, 100);

  let status: CargoStatus = 'normal';
  if (percentage >= 90) {
    status = 'overload';
  } else if (percentage >= 70) {
    status = 'warning';
  }

  return {
    totalWeight,
    limit,
    percentage,
    status,
  };
};
