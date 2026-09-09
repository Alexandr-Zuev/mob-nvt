import { CargoItem, WeightSummary, DataSourceType, CargoStatus } from '../types';
import { fetchCargoItems as fetchMockItems } from './mockApi';
import { wifiService } from '../data/wifi/WifiService';

// Переключатель источника данных: false = реальный Wi-Fi, true = мок
const useMockServices = false;

// Получение данных в зависимости от источника
export const fetchCargoItems = async (source: DataSourceType): Promise<CargoItem[]> => {
  if (useMockServices) {
    return fetchMockItems();
  }

  switch (source) {
    case 'bluetooth':
      if (!wifiService.isConnected) {
        throw new Error('Нет подключенных Wi-Fi устройств');
      }
      const deviceId = wifiService.getConnectedDeviceId();
      if (!deviceId) {
        throw new Error('Не удалось получить ID устройства');
      }
      const weight = await wifiService.readWeightData();
      if (weight === null) {
        return [];
      }
      return [{
        id: `${Date.now()}-wifi-${deviceId.slice(0, 8)}`,
        name: `Wi-Fi Весы`,
        weight,
        date: new Date().toISOString(),
        status: determineStatus(weight),
        source: 'bluetooth',
      }];

    case 'mock':
    default:
      return fetchMockItems();
  }
};

// Подписка на обновления в реальном времени
export const subscribeToUpdates = (
  source: DataSourceType,
  callback: (item: CargoItem) => void
) => {
  if (useMockServices) {
    // Мок-режим: симулируем обновления
    const interval = setInterval(() => {
      fetchMockItems().then(items => {
        if (items.length > 0) {
          callback(items[0]);
        }
      });
    }, 5000);
    return () => clearInterval(interval);
  }

  switch (source) {
    case 'bluetooth': {
      const deviceId = wifiService.getConnectedDeviceId();
      if (!deviceId) {
        return () => {};
      }
      // Подписываемся на обновления через Wi-Fi callback
      wifiService.setCallbacks({
        onDataReceived: (rawData: string, weight: number | null) => {
          if (weight !== null) {
            callback({
              id: `${Date.now()}-wifi-${deviceId.slice(0, 8)}`,
              name: `Wi-Fi Весы`,
              weight,
              date: new Date().toISOString(),
              status: determineStatus(weight),
              source: 'bluetooth',
            });
          }
        },
      });
      return () => {};
    }

    default:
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

const determineStatus = (weight: number): CargoStatus => {
  if (weight >= 900) return 'overload';
  if (weight >= 700) return 'warning';
  return 'normal';
};
