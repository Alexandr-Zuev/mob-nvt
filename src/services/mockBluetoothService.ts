import { CargoItem, CargoStatus } from '../types';

// Симуляция BLE устройств
const MOCK_DEVICES = [
  { id: 'ble-1', name: 'Smart Scale Pro', rssi: -65 },
  { id: 'ble-2', name: 'Industrial Sensor', rssi: -72 },
];

// Генерация случайного веса
const generateRandomWeight = (): number => {
  return Math.round((Math.random() * 1200 + 50) * 100) / 100;
};

const determineStatus = (weight: number): CargoStatus => {
  if (weight >= 900) return 'overload';
  if (weight >= 700) return 'warning';
  return 'normal';
};

// Симуляция сканирования
export const startScan = async (): Promise<void> => {
  console.log('BLE: Начало сканирования...');
  await new Promise(resolve => setTimeout(resolve, 2000));
  console.log('BLE: Найдены устройства:', MOCK_DEVICES);
};

// Симуляция подключения
export const connectToDevice = async (deviceId: string): Promise<boolean> => {
  console.log(`BLE: Подключение к ${deviceId}...`);
  await new Promise(resolve => setTimeout(resolve, 1500));
  console.log(`BLE: Подключено к ${deviceId}`);
  return true;
};

// Симуляция чтения данных
export const readWeightData = async (deviceId: string): Promise<CargoItem | null> => {
  const weight = generateRandomWeight();
  console.log(`BLE: Чтение данных с ${deviceId}... Вес: ${weight} кг`);

  return {
    id: `${Date.now()}-ble`,
    name: `BLE Весы (${MOCK_DEVICES.find(d => d.id === deviceId)?.name || 'Unknown'})`,
    weight,
    date: new Date().toISOString(),
    status: determineStatus(weight),
    source: 'bluetooth',
  };
};

// Симуляция подписки на обновления
export const subscribeToWeightUpdates = (
  deviceId: string,
  onWeightUpdate: (cargoItem: CargoItem) => void
) => {
  console.log(`BLE: Подписка на обновления с ${deviceId}`);

  // Симуляция периодических обновлений
  const interval = setInterval(() => {
    const weight = generateRandomWeight();
    const cargoItem: CargoItem = {
      id: `${Date.now()}-ble`,
      name: `BLE Весы (${MOCK_DEVICES.find(d => d.id === deviceId)?.name || 'Unknown'})`,
      weight,
      date: new Date().toISOString(),
      status: determineStatus(weight),
      source: 'bluetooth',
    };
    onWeightUpdate(cargoItem);
  }, 3000);

  // Возвращаем функцию для отписки
  return () => {
    console.log(`BLE: Отписка от ${deviceId}`);
    clearInterval(interval);
  };
};

// Симуляция проверки статуса Bluetooth
export const checkBluetoothStatus = async (): Promise<boolean> => {
  console.log('BLE: Проверка статуса Bluetooth...');
  await new Promise(resolve => setTimeout(resolve, 500));
  console.log('BLE: Bluetooth включен');
  return true;
};

// Симуляция получения списка устройств
export const getConnectedDevices = async () => {
  return MOCK_DEVICES;
};