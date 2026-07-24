import { CargoItem, CargoStatus, WifiConnectionConfig } from '../types';

let isConnected = false;
let messageCallback: ((cargoItem: CargoItem) => void) | null = null;

// Генерация случайного веса
const generateRandomWeight = (): number => {
  return Math.round((Math.random() * 1200 + 50) * 100) / 100;
};

const determineStatus = (weight: number): CargoStatus => {
  if (weight >= 900) return 'overload';
  if (weight >= 700) return 'warning';
  return 'normal';
};

// Симуляция подключения к MQTT
export const connectToMqtt = async (config?: WifiConnectionConfig): Promise<boolean> => {
  console.log('WiFi: Подключение к MQTT брокеру...');
  console.log('Config:', config || 'Используются настройки по умолчанию');

  await new Promise(resolve => setTimeout(resolve, 2000));
  isConnected = true;
  console.log('WiFi: Подключено к MQTT брокеру');

  // Начинаем симуляцию входящих сообщений
  startSimulatingMessages();

  return true;
};

// Симуляция входящих сообщений
const startSimulatingMessages = () => {
  if (!isConnected) return;

  setInterval(() => {
    const weight = generateRandomWeight();
    const cargoItem: CargoItem = {
      id: `${Date.now()}-wifi`,
      name: 'WiFi Весы',
      weight,
      date: new Date().toISOString(),
      status: determineStatus(weight),
      source: 'wifi',
    };

    console.log(`WiFi: Новое сообщение - Вес: ${weight} кг`);
    messageCallback?.(cargoItem);
  }, 4000);
};

// Обработка сообщений
export const onWeightMessage = (callback: (cargoItem: CargoItem) => void): void => {
  messageCallback = callback;
  console.log('WiFi: Установлен обработчик сообщений');
};

// Симуляция отключения
export const disconnectFromMqtt = (): void => {
  isConnected = false;
  messageCallback = null;
  console.log('WiFi: Отключено от MQTT брокера');
};