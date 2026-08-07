import { CargoItem, CargoStatus } from '../types';

// Симуляция BLE устройств (Peripheral-подобные объекты)
const MOCK_DEVICES: any[] = [
  { id: 'ble-1', name: 'ESP32-Scale-Pro', rssi: -65, advertising: {} },
  { id: 'ble-2', name: 'ESP32-Industrial', rssi: -72, advertising: {} },
  { id: 'ble-3', name: 'ESP32-Weighing', rssi: -80, advertising: {} },
];

const BLE_SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
const BLE_CHAR_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';

// Генерация случайного веса
const generateRandomWeight = (): number => {
  return Math.round((Math.random() * 1200 + 50) * 100) / 100;
};

const determineStatus = (weight: number): CargoStatus => {
  if (weight >= 900) return 'overload';
  if (weight >= 700) return 'warning';
  return 'normal';
};

// ═══════════════════════════════════════════════════════
//  Состояние mock-сессии
// ═══════════════════════════════════════════════════════
let currentDeviceId: string | null = null;
let mockSubscriptions: Record<string, ReturnType<typeof setInterval>> = {};

// ═══════════════════════════════════════════════════════
//  Инициализация
// ═══════════════════════════════════════════════════════

export const initializeBLE = async (): Promise<void> => {
  console.log('MOCK: BLE Manager initialized');
};

export const enableBluetooth = async (): Promise<boolean> => {
  console.log('MOCK: Bluetooth включён');
  return true;
};

export const checkBluetoothStatus = async (): Promise<boolean> => {
  console.log('MOCK: Bluetooth включен');
  return true;
};

export const getBLEState = async (): Promise<string> => 'on';

// ═══════════════════════════════════════════════════════
//  Сканирование устройств
// ═══════════════════════════════════════════════════════

export const startScan = async (
  _serviceUUIDs: string[] = [],
  _duration: number = 5
): Promise<void> => {
  console.log('MOCK: Сканирование запущено...');
  // Mock: устройства "находятся" мгновенно
};

export const stopScan = async (): Promise<void> => {
  console.log('MOCK: Сканирование остановлено');
};

/**
 * Симуляция получения спаренных устройств
 */
export const getBondedDevices = async (): Promise<any[]> => {
  console.log(`MOCK: Найдено спаренных устройств: ${MOCK_DEVICES.length}`);
  return MOCK_DEVICES;
};

/**
 * Подписка на обнаружение устройств (эмуляция события)
 */
export const onDeviceDiscover = (
  callback: (device: any) => void
): (() => void) => {
  MOCK_DEVICES.forEach((device) => callback(device));
  return () => console.log('MOCK: Отписка от discover');
};

// ═══════════════════════════════════════════════════════
//  Подключение / отключение
// ═══════════════════════════════════════════════════════

export const connectToDevice = async (device: any): Promise<boolean> => {
  console.log(`MOCK: Подключение к ${device.name || device.id}...`);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  currentDeviceId = device.id;
  console.log(`MOCK: Подключено к ${device.name || device.id}`);
  return true;
};

export const disconnectFromDevice = async (deviceId: string): Promise<void> => {
  console.log(`MOCK: Отключено от ${deviceId}`);
  if (mockSubscriptions[deviceId]) {
    clearInterval(mockSubscriptions[deviceId]);
    delete mockSubscriptions[deviceId];
  }
  if (currentDeviceId === deviceId) {
    currentDeviceId = null;
  }
};

// ═══════════════════════════════════════════════════════
//  Чтение / запись данных
// ═══════════════════════════════════════════════════════

export const readWeightData = async (deviceId: string): Promise<CargoItem | null> => {
  const device = MOCK_DEVICES.find((d) => d.id === deviceId);
  const weight = generateRandomWeight();
  console.log(`MOCK: Чтение с ${device?.name || deviceId}... Вес: ${weight} кг`);

  return {
    id: `${Date.now()}-mock-ble`,
    name: `BLE Весы (${device?.name || deviceId})`,
    weight,
    date: new Date().toISOString(),
    status: determineStatus(weight),
    source: 'bluetooth',
  };
};

export const writeToDevice = async (
  _deviceId: string,
  value: number | string
): Promise<boolean> => {
  console.log(`MOCK: Запись на устройство: ${value}`);
  return true;
};

export const subscribeToWeightUpdates = (
  deviceId: string,
  onWeightUpdate: (cargoItem: CargoItem) => void
): (() => void) => {
  console.log(`MOCK: Подписка на обновления с ${deviceId}`);

  const interval = setInterval(() => {
    const device = MOCK_DEVICES.find((d) => d.id === deviceId);
    const weight = generateRandomWeight();
    const cargoItem: CargoItem = {
      id: `${Date.now()}-mock-ble-${deviceId.slice(0, 8)}`,
      name: `BLE Весы (${device?.name || deviceId})`,
      weight,
      date: new Date().toISOString(),
      status: determineStatus(weight),
      source: 'bluetooth',
    };
    onWeightUpdate(cargoItem);
  }, 3000);

  mockSubscriptions[deviceId] = interval;

  return () => {
    console.log(`MOCK: Отписка от ${deviceId}`);
    clearInterval(interval);
    delete mockSubscriptions[deviceId];
  };
};

// ═══════════════════════════════════════════════════════
//  Хелперы
// ═══════════════════════════════════════════════════════

export const getCurrentDevice = () => {
  if (!currentDeviceId) return null;
  return MOCK_DEVICES.find((d) => d.id === currentDeviceId) || null;
};

export const setCurrentDevice = (device: any | null) => {
  currentDeviceId = device?.id || null;
};

/**
 * Alias для совместимости с dataApi
 */
export const getConnectedDevices = async () => {
  return MOCK_DEVICES;
};