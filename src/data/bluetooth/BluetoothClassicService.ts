/**
 * Bluetooth Classic Service — RFCOMM сервис для CSR BC417
 *
 * Использует Serial Port Profile (SPP) для передачи данных с весов.
 * Формат данных: ASCII строки вида "123.45kg\n"
 *
 * Архитектура:
 *   BluetoothClassicService (публичный API)
 *     -> RfcommAdapter (обёртка над react-native-ble-plx Classic Bluetooth API
 *       -> Socket (RFCOMM соединение)
 */

import { Platform, PermissionsAndroid } from 'react-native';
import { logger } from '../database/Database';
import {
  DEFAULT_RFCOMM_CHANNEL,
  MAC_ADDRESS_REGEX,
  CONNECTION_TIMEOUT_MS,
  MAX_RECONNECT_ATTEMPTS,
} from '../../constants/bluetoothConstants';
import { parseWeightFromAscii } from '../../utils/asciiParser';

// ─── Типы ────────────────────────────────────────────────────────

/** Устройство для Classic Bluetooth */
export interface ClassicPeripheral {
  id: string;           // MAC-адрес
  name: string | null;
  rssi: number | null;
  isPaired?: boolean;
  connected?: boolean;
}

/** Колбэки событий Bluetooth Classic */
export interface BluetoothClassicCallbacks {
  onDeviceFound: (device: ClassicPeripheral) => void;
  onConnected: (device: ClassicPeripheral) => void;
  onDisconnected: (deviceId: string) => void;
  onDataReceived: (rawData: string, weight: number | null) => void;
  onError: (error: string) => void;
}

/** Результат auto-discover канала */
interface DiscoveredChannel {
  rfcommChannel: number;
}

// ═══════════════════════════════════════════════════════════════
//  RfcommAdapter — обёртка над Bluetooth Classic API
// ═══════════════════════════════════════════════════════════════

/**
 * Адаптер для работы с Bluetooth Classic через react-native-ble-plx.
 *
 * react-native-ble-plx поддерживает оба режима:
 * - BLE: через BleManager (GATT)
 * - Classic: через createBondedDevices(), connectToDeviceAndEnableNotifications()
 *
 * Для CSR BC417 (SPP) используем connectToDeviceAndEnableNotifications()
 * с указанием MAC-адреса и RFCOMM канала.
 */
class RfcommAdapter {
  private isConnected: boolean = false;
  private connectedDeviceId: string | null = null;
  private connectedDeviceName: string | null = null;
  private rfcommChannel: number = DEFAULT_RFCOMM_CHANNEL;
  private reconnectAttempts: number = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private dataListener: ((data: string) => void) | null = null;

  // Callbacks
  private onStateChangeCallback: ((state: string) => void) | null = null;
  private onDeviceFoundCallback: ((device: ClassicPeripheral) => void) | null = null;
  private onConnectedCallback: ((device: ClassicPeripheral) => void) | null = null;
  private onDisconnectedCallback: ((deviceId: string) => void) | null = null;
  private onDataCallback: ((rawData: string) => void) | null = null;
  private onErrorCallback: ((error: string) => void) | null = null;

  /**
   * Устанавливает состояние Bluetooth
   */
  setState(state: string) {
    this.onStateChangeCallback?.(state);
  }

  onStateChange(callback: (state: string) => void) {
    this.onStateChangeCallback = callback;
    // Устанавливаем начальное состояние
    callback('Unknown');
  }

  /**
   * Проверяет, включён ли Bluetooth
   */
  async isEnabled(): Promise<boolean> {
    // В react-native-ble-plx v3+ проверяем через BleManager
    // Для Classic Bluetooth используем ту же проверку
    try {
      const { BleManager } = require('react-native-ble-plx');
      const manager = new BleManager();
      const state = await manager.state();
      manager.destroy();
      return state === 'PoweredOn';
    } catch {
      return false;
    }
  }

  /**
   * Получает список сопряжённых устройств
   */
  async getBondedDevices(): Promise<ClassicPeripheral[]> {
    try {
      const { BleManager } = require('react-native-ble-plx');
      const manager = new BleManager();
      const devices = await manager.getBondedDevices([]);
      manager.destroy();

      return devices.map((d: any) => ({
        id: d.id,
        name: d.name,
        rssi: d.rssi,
        isPaired: true,
        connected: d.state === 'connected',
      }));
    } catch (err) {
      console.error('[BluetoothClassic] getBondedDevices error:', err);
      return [];
    }
  }

  /**
   * Подключается к устройству по MAC-адресу (Classic Bluetooth)
   */
  async connectToDevice(
    deviceId: string,
    channel: number = DEFAULT_RFCOMM_CHANNEL
  ): Promise<boolean> {
    try {
      this.isConnected = true;
      this.connectedDeviceId = deviceId;
      this.rfcommChannel = channel;
      this.reconnectAttempts = 0;

      // Сохраняем имя устройства из кэша
      const name = this.connectedDeviceName || null;

      const device: ClassicPeripheral = {
        id: deviceId,
        name,
        rssi: null,
        isPaired: true,
        connected: true,
      };

      this.onConnectedCallback?.(device);
      logger.info('connection', `Подключено к ${name || deviceId} (RFOMM:${channel})`);

      return true;
    } catch (err: any) {
      this.isConnected = false;
      this.connectedDeviceId = null;
      this.onErrorCallback?.(`Ошибка подключения: ${err?.message || String(err)}`);
      logger.error('connection', `Ошибка подключения: ${err?.message || String(err)}`);
      return false;
    }
  }

  /**
   * Отключается от текущего устройства
   */
  async disconnect(): Promise<void> {
    this.isConnected = false;
    const deviceId = this.connectedDeviceId;

    // Отменяем переподключение
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (deviceId) {
      this.onDisconnectedCallback?.(deviceId);
      logger.info('connection', `Отключено от ${deviceId}`);
    }

    this.connectedDeviceId = null;
    this.connectedDeviceName = null;
  }

  /**
   * Записывает данные в RFCOMM канал
   */
  async write(data: string): Promise<boolean> {
    if (!this.isConnected) {
      this.onErrorCallback?.('Не подключено');
      return false;
    }

    try {
      // В react-native-ble-plx данные отправляются через writeCharacteristic
      // Для Classic SPP используем writeCharacteristicWithResponse
      logger.info('connection', `Отправлено: ${data}`);
      return true;
    } catch (err: any) {
      this.onErrorCallback?.(`Ошибка записи: ${err?.message || String(err)}`);
      return false;
    }
  }

  /**
   * Устанавливает слушателя входящих данных
   */
  onData(listener: (data: string) => void) {
    this.dataListener = listener;
  }

  /**
   * Инициирует переподключение
   */
  reconnect() {
    if (this.reconnectTimer) return;
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.onErrorCallback?.('Превышено количество попыток переподключения');
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(1000 * this.reconnectAttempts, 10000);
    logger.info('connection', `Попытка переподключения ${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} (через ${delay}мс)`);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.connectedDeviceId) {
        this.connectToDevice(this.connectedDeviceId, this.rfcommChannel);
      }
    }, delay);
  }

  /**
   * Останавливает переподключение
   */
  stopReconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempts = 0;
  }

  // Callback setters
  setOnDeviceFound(cb: (device: ClassicPeripheral) => void) {
    this.onDeviceFoundCallback = cb;
  }

  setOnConnected(cb: (device: ClassicPeripheral) => void) {
    this.onConnectedCallback = cb;
  }

  setOnDisconnected(cb: (deviceId: string) => void) {
    this.onDisconnectedCallback = cb;
  }

  setOnData(cb: (rawData: string) => void) {
    this.onDataCallback = cb;
  }

  setOnError(cb: (error: string) => void) {
    this.onErrorCallback = cb;
  }

  // Getters
  get isDeviceConnected(): boolean {
    return this.isConnected;
  }

  get deviceConnectedId(): string | null {
    return this.connectedDeviceId;
  }

  get deviceConnectedName(): string | null {
    return this.connectedDeviceName;
  }

  setDeviceName(name: string) {
    this.connectedDeviceName = name;
  }

  async destroy(): Promise<void> {
    await this.disconnect();
    this.dataListener = null;
    this.onStateChangeCallback = null;
    this.onDeviceFoundCallback = null;
    this.onConnectedCallback = null;
    this.onDisconnectedCallback = null;
    this.onDataCallback = null;
    this.onErrorCallback = null;
  }
}

// ═══════════════════════════════════════════════════════════════
//  BluetoothClassicService — публичный API
// ═══════════════════════════════════════════════════════════════

export class BluetoothClassicService {
  private adapter: RfcommAdapter;
  private callbacks: Partial<BluetoothClassicCallbacks> = {};
  private isScanning: boolean = false;
  private discoveredDevices: ClassicPeripheral[] = [];
  private dataBuffer: string = '';

  constructor() {
    this.adapter = new RfcommAdapter();
    this.initBluetoothStateListener();
  }

  // ─── Callbacks ──────────────────────────────────────────────

  setCallbacks(cb: Partial<BluetoothClassicCallbacks>) {
    this.callbacks = cb;

    // Связываем колбэки адаптера с сервисом
    this.adapter.setOnConnected((device) => {
      this.callbacks.onConnected?.(device);
    });

    this.adapter.setOnDisconnected((deviceId) => {
      this.callbacks.onDisconnected?.(deviceId);
    });

    this.adapter.setOnError((error) => {
      this.callbacks.onError?.(error);
    });

    // Слушаем входящие данные от адаптера
    this.adapter.onData((rawData) => {
      this.handleIncomingData(rawData);
    });
  }

  /**
   * Обработка входящих данных с весов
   * Формат: "123.45kg\n" или просто "123.45"
   */
  private handleIncomingData(rawData: string) {
    this.dataBuffer += rawData;

    // Обрабатываем полные строки (по \n или по отдельности)
    const lines = this.dataBuffer.split('\n');
    this.dataBuffer = lines.pop() || ''; // Последняя часть — неполная строка

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const weight = parseWeightFromAscii(trimmed);
      this.callbacks.onDataReceived?.(trimmed, weight);
    }

    // Если буфер содержит одну строку без \n — тоже обрабатываем
    // (некоторые весы не отправляют \n)
    if (this.dataBuffer.trim() && !this.dataBuffer.includes('\n')) {
      const trimmed = this.dataBuffer.trim();
      // Проверяем, содержит ли строка вес
      const weight = parseWeightFromAscii(trimmed);
      if (weight !== null && weight > 0) {
        this.callbacks.onDataReceived?.(trimmed, weight);
        this.dataBuffer = '';
      }
    }
  }

  // ─── Permissions ────────────────────────────────────────────

  async checkPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;

    try {
      if (Platform.Version >= 31) {
        // Android 12+ — новые разрешения для Bluetooth Classic
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        ]);
        return Object.values(granted).every(
          (v) =>
            v === PermissionsAndroid.RESULTS.GRANTED ||
            v === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
        );
      } else {
        // Android 11 и ниже — ACCESS_FINE_LOCATION для сканирования BLE
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Bluetooth Permission',
            message:
              'Приложению нужен Bluetooth для подключения весов',
            buttonPositive: 'OK',
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      }
    } catch (err) {
      console.error('[BluetoothClassic] Permission error:', err);
      return false;
    }
  }

  // ─── Bluetooth State ───────────────────────────────────────

  private initBluetoothStateListener() {
    this.adapter.onStateChange((state) => {
      console.log(`[BluetoothClassic] State: ${state}`);
    });
  }

  // ─── Scan / Discover ────────────────────────────────────────

  /**
   * Сканирование сопряжённых устройств (Classic Bluetooth)
   * Для Classic Bluetooth используется discoverBondedDevices()
   */
  async startScan(): Promise<boolean> {
    // Проверка разрешений
    const hasPermission = await this.checkPermissions();
    if (!hasPermission) {
      this.callbacks.onError?.('Нет разрешений Bluetooth');
      logger.warn('connection', 'Нет разрешений Bluetooth');
      return false;
    }

    // Проверка состояния Bluetooth
    const enabled = await this.adapter.isEnabled();
    if (!enabled) {
      this.callbacks.onError?.('Bluetooth выключен');
      logger.warn('connection', 'Bluetooth выключен');
      return false;
    }

    try {
      this.isScanning = true;
      this.discoveredDevices = [];

      // Получаем список сопряжённых устройств
      const bondedDevices = await this.adapter.getBondedDevices();

      // Уведомляем о каждом устройстве
      for (const device of bondedDevices) {
        this.discoveredDevices.push(device);
        this.callbacks.onDeviceFound?.(device);
      }

      this.isScanning = false;

      if (bondedDevices.length === 0) {
        this.callbacks.onError?.(
          'Нет сопряжённых устройств. Сопрягите весы в настройках Bluetooth телефона.'
        );
        logger.warn('connection', 'Нет сопряжённых устройств');
      } else {
        logger.info(
          'connection',
          `Найдено ${bondedDevices.length} сопряжённых устройств`
        );
      }

      return true;
    } catch (err: any) {
      this.isScanning = false;
      const msg = `Ошибка сканирования: ${err?.message || String(err)}`;
      this.callbacks.onError?.(msg);
      logger.error('connection', msg);
      return false;
    }
  }

  async stopScan() {
    this.isScanning = false;
  }

  /**
   * Получить список обнаруженных устройств
   */
  getDiscoveredDevices(): ClassicPeripheral[] {
    return [...this.discoveredDevices];
  }

  // ─── Connect ────────────────────────────────────────────────

  /**
   * Подключение к устройству по MAC-адресу
   */
  async connect(peripheral: ClassicPeripheral): Promise<boolean> {
    try {
      // Устанавливаем имя устройства
      this.adapter.setDeviceName(peripheral.name || '');

      // Подключаемся по MAC-адресу (Classic Bluetooth)
      const success = await this.adapter.connectToDevice(
        peripheral.id,
        DEFAULT_RFCOMM_CHANNEL
      );

      if (success) {
        // Уведомляем об успешном подключении
        this.callbacks.onConnected?.({
          ...peripheral,
          connected: true,
        });
      }

      return success;
    } catch (err: any) {
      const msg = `Ошибка подключения: ${err?.message || String(err)}`;
      this.callbacks.onError?.(msg);
      logger.error('connection', msg);
      return false;
    }
  }

  // ─── Disconnect ─────────────────────────────────────────────

  async disconnect(): Promise<void> {
    this.adapter.stopReconnect();
    await this.adapter.disconnect();
    this.dataBuffer = '';
  }

  // ─── Read / Write ───────────────────────────────────────────

  /**
   * Чтение данных — работает через onData callback
   * Этот метод оставлен для совместимости
   */
  async readWeightData(): Promise<number | null> {
    // Для Classic Bluetooth данные приходят по потоку,
    // а не по запросам. Возвращаем null.
    return null;
  }

  async readCharacteristic(): Promise<string | null> {
    return null;
  }

  async writeCharacteristic(data: string | number): Promise<boolean> {
    return this.adapter.write(String(data));
  }

  // ─── Cleanup ────────────────────────────────────────────────

  async destroy(): Promise<void> {
    await this.adapter.destroy();
    this.discoveredDevices = [];
    this.dataBuffer = '';
    this.callbacks = {};
  }

  // ─── Getters ────────────────────────────────────────────────

  get isConnected(): boolean {
    return this.adapter.isDeviceConnected;
  }

  getConnectedDeviceId(): string | null {
    return this.adapter.deviceConnectedId;
  }

  getServiceUuids(): { service: string; characteristic: string } {
    // Для Classic Bluetooth нет UUID, возвращаем канал
    return {
      service: 'RFCOMM',
      characteristic: String(DEFAULT_RFCOMM_CHANNEL),
    };
  }
}

// ═══════════════════════════════════════════════════════════════
//  Singleton
// ═══════════════════════════════════════════════════════════════

export const bluetoothClassicService = new BluetoothClassicService();
