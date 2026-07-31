import { Platform, PermissionsAndroid } from 'react-native';
import { logger } from '../database/Database';

// Динамический импорт — Metro не пытается собрать нативный модуль для веба
let BleManager: any;
let Device: any;
let BleError: any;
let Subscription: any;
let State: any;

try {
  const bleModule = require('react-native-ble-plx');
  BleManager = bleModule.BleManager;
  Device = bleModule.Device;
  BleError = bleModule.BleError;
  Subscription = bleModule.Subscription;
  State = bleModule.State;
} catch {
  // web / native unavailable — все методы вернут false
}

/** Decode base64 string (react-native-ble-plx format) to readable string */
function base64ToString(base64: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  let len = base64.length;
  while (len > 0 && base64[len - 1] === '=') len--;
  const getIdx = (c: string) => chars.indexOf(c);
  for (let i = 0; i < len; ) {
    const a = getIdx(base64[i++]) ?? 0;
    const b = getIdx(base64[i++]) ?? 0;
    const c = getIdx(base64[i++]) ?? 0;
    const d = getIdx(base64[i++]) ?? 0;
    result += String.fromCharCode((a << 2) | (b >> 4));
    result += String.fromCharCode(((b & 0x0f) << 4) | (c >> 2));
    result += String.fromCharCode(((c & 0x03) << 6) | d);
  }
  return result;
}

export interface BleCallbacks {
  onDeviceFound: (device: any) => void;
  onConnected: (device: any) => void;
  onDisconnected: (deviceId: string) => void;
  onDataReceived: (rawData: string, weight: number | null) => void;
  onError: (error: string) => void;
}

export class BleService {
  private manager: any = null;
  private connectedDevice: any = null;
  private stateSubscription: any = null;
  private disconnectSubscription: any = null;
  private scanListener: ((error: any | null, scannedDevice: any | null) => void) | null = null;

  // Callbacks
  private callbacks: Partial<BleCallbacks> = {};

  // UUID service/characteristic для весов
  private serviceUUID: string = '0000180d-0000-1000-8000-00805f9b34fb';
  private charUUID: string = '00002a37-0000-1000-8000-00805f9b34fb';

  constructor() {
    // Guard: BleManager не доступен в web / при hot reload Metro / если native module не загружен
    try {
      this.manager = new BleManager();
      this.setupStateListener();
    } catch (err) {
      console.warn('[BLE] BleManager initialization failed (web/hot reload?):', err);
      this.manager = null;
    }
  }

  private get isBleReady() {
    return this.manager !== null && this.connectedDevice !== null;
  }

  /**
   * Слушатель состояния Bluetooth (вкл/выкл)
   * onStateChange возвращает Subscription — вызываем .remove() для отписки
   */
  private setupStateListener() {
    if (!this.manager) return;
    this.stateSubscription = this.manager.onStateChange((state: any) => {
      console.log(`[BLE] State: ${state}`);
      if (state === State.PoweredOn) {
        logger.info('system', 'Bluetooth включён');
      } else if (state === State.PoweredOff) {
        logger.warn('system', 'Bluetooth выключен');
        this.disconnect().catch(() => {});
      }
    }, true); // true = emitCurrentState
  }

  // ==================== Callbacks ====================

  setCallbacks(cb: Partial<BleCallbacks>) {
    this.callbacks = cb;
  }

  private get onDeviceFound() { return this.callbacks.onDeviceFound ?? (() => {}); }
  private get onConnected() { return this.callbacks.onConnected ?? (() => {}); }
  private get onDisconnected() { return this.callbacks.onDisconnected ?? (() => {}); }
  private get onDataReceived() { return this.callbacks.onDataReceived ?? (() => {}); }
  private get onError() { return this.callbacks.onError ?? (() => {}); }

  setServiceUuids(service: string, characteristic: string) {
    this.serviceUUID = service;
    this.charUUID = characteristic;
  }

  // ==================== Permissions ====================

  /**
   * Проверка разрешений для BLE на Android.
   * Android 12+ (API 31+): BLUETOOTH_SCAN + BLUETOOTH_CONNECT
   * До Android 12: ACCESS_FINE_LOCATION
   */
  async checkPermissions(): Promise<boolean> {
    if (!this.manager) return false;
    if (Platform.OS !== 'android') return true;

    try {
      // Android 12+ проверяет по наличию разрешений
      const bluetoothScan = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        {
          title: 'Доступ к Bluetooth',
          message: 'Требуется для поиска весов',
          buttonPositive: 'OK',
        },
      );
      const bluetoothConnect = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        {
          title: 'Доступ к Bluetooth',
          message: 'Требуется для подключения к весам',
          buttonPositive: 'OK',
        },
      );
      const location = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Доступ к местоположению',
          message: 'Bluetooth требует доступ к местоположению',
          buttonPositive: 'OK',
        },
      );

      return (
        bluetoothScan === PermissionsAndroid.RESULTS.GRANTED &&
        bluetoothConnect === PermissionsAndroid.RESULTS.GRANTED &&
        location === PermissionsAndroid.RESULTS.GRANTED
      );
    } catch (err) {
      console.error('[BLE] Permission error:', err);
      return false;
    }
  }

  // ==================== Scan ====================

  /**
   * Сканирование устройств.
   * startDeviceScan — manager method, callback получает (error, Device | null)
   */
  async startScan(nameFilter?: string): Promise<boolean> {
    if (!this.manager) {
      this.onError('BLE не доступен');
      return false;
    }
    try {
      const hasPermission = await this.checkPermissions();
      if (!hasPermission) {
        const msg = 'Нет разрешений Bluetooth';
        this.onError(msg);
        logger.warn('connection', msg);
        return false;
      }

      if (!this.manager) return false;
      this.stopScan();

      this.scanListener = (error, scannedDevice) => {
        if (error) {
          console.error('[BLE] Scan error:', error);
          this.onError(error.message || 'Ошибка сканирования');
          return;
        }
        if (!scannedDevice) return;

        // Фильтр по имени
        if (nameFilter && scannedDevice.name && !scannedDevice.name.toLowerCase().includes(nameFilter.toLowerCase())) {
          return;
        }

        this.onDeviceFound(scannedDevice);
      };

      await this.manager.startDeviceScan(
        null, // null = сканировать все устройства
        { allowDuplicates: false },
        this.scanListener!,
      );

      logger.info('connection', `Сканирование запущено${nameFilter ? ` (фильтр: ${nameFilter})` : ''}`);
      return true;
    } catch (err) {
      const msg = `Ошибка сканирования: ${err}`;
      this.onError(msg);
      logger.error('connection', msg);
      return false;
    }
  }

  /**
   * Остановить сканирование.
   */
  stopScan() {
    if (!this.manager || !this.scanListener) return;
    this.manager.stopDeviceScan().catch(() => {});
    this.scanListener = null;
  }

  // ==================== Connect ====================

  /**
   * Подключение к устройству и начало чтения данных.
   * Паттерн: connectToDevice -> discoverAllServicesAndCharacteristicsForDevice -> monitorCharacteristicForDevice
   */
  async connect(device: any): Promise<boolean> {
    if (!this.manager) {
      this.onError('BLE не доступен');
      return false;
    }
    try {
      this.stopScan();

      // Disconnect previous
      if (this.connectedDevice) {
        await this.disconnect().catch(() => {});
      }

      logger.info('connection', `Подключение к ${device.name || device.id}...`);

      // Step 1: Connect to device by ID
      const connectedDevice = await this.manager!.connectToDevice(device.id);
      this.connectedDevice = connectedDevice;

      // Step 2: Discover services & characteristics (manager method)
      try {
        await this.manager!.discoverAllServicesAndCharacteristicsForDevice(device.id);
        console.log('[BLE] Services & characteristics discovered');
      } catch (discoverErr) {
        console.warn('[BLE] Discover warning (non-fatal):', discoverErr);
      }

      // Step 3: Auto-discover scale characteristics from discovered services
      await this.discoverScaleCharacteristics(device.id);

      // Step 4: Set up disconnect listener
      this.setupDisconnectListener(device.id);

      // Step 5: Start monitoring characteristic for weight data
      await this.startMonitoring(device.id);

      this.onConnected(connectedDevice);
      logger.info('connection', `Подключено к ${device.name || device.id}`);
      return true;
    } catch (err) {
      const msg = `Ошибка подключения: ${err}`;
      this.onError(msg);
      logger.error('connection', msg);
      return false;
    }
  }

  /**
   * Найти характеристики весов среди обнаруженных сервисов.
   * Пробует несколько распространённых паттернов UUID.
   */
  private async discoverScaleCharacteristics(deviceId: string) {
    try {
      if (!this.manager) return;
      const services = await this.manager.servicesForDevice(deviceId);
      console.log('[BLE] Services:', services.map((s: any) => s.uuid));

      // Паттерн 1: Heart Rate profile (часто используется в весах)
      const hrService = services.find(
        (s: any) => s.uuid.toLowerCase() === '0000180d-0000-1000-8000-00805f9b34fb',
      );
      if (hrService) {
        const hrChars = await this.manager.characteristicsForDevice(deviceId, hrService.uuid);
        const hrChar = hrChars.find(
          (c: any) => c.uuid.toLowerCase() === '00002a37-0000-1000-8000-00805f9b34fb',
        );
        if (hrChar && (hrChar.isNotifiable || hrChar.isIndicatable)) {
          this.serviceUUID = hrService.uuid;
          this.charUUID = hrChar.uuid;
          console.log(`[BLE] Scale via HR: ${this.serviceUUID}/${this.charUUID}`);
          return;
        }
      }

      // Паттерн 2: первый сервис с characteristic, имеющим Notify/Indicate
      for (const service of services) {
        const chars = await this.manager.characteristicsForDevice(deviceId, service.uuid);
        for (const char of chars) {
          if (char.isNotifiable || char.isIndicatable) {
            this.serviceUUID = service.uuid;
            this.charUUID = char.uuid;
            console.log(`[BLE] Notify char: ${service.uuid}/${char.uuid}`);
            return;
          }
        }
      }

      // Паттерн 3: fallback — первый сервис, первая характеристика
      if (services.length > 0) {
        const firstChars = await this.manager.characteristicsForDevice(deviceId, services[0].uuid);
        if (firstChars.length > 0) {
          this.serviceUUID = services[0].uuid;
          this.charUUID = firstChars[0].uuid;
          console.log(`[BLE] Fallback: ${this.serviceUUID}/${this.charUUID}`);
        }
      }
    } catch (err) {
      console.warn('[BLE] Discover warning:', err);
    }
  }

  /**
   * Подписаться на событие отключения устройства.
   */
  private setupDisconnectListener(deviceId: string) {
    if (this.disconnectSubscription) {
      this.disconnectSubscription.remove();
    }
    if (this.manager) {
      this.disconnectSubscription = this.manager.onDeviceDisconnected(
        deviceId,
        (error: any, device: any) => {
          if (error) {
            console.warn('[BLE] Disconnect error:', error);
          }
          console.log(`[BLE] Device disconnected: ${deviceId}`);
          this.connectedDevice = null;
          this.onDisconnected(deviceId);
        },
      );
    }
  }

  /**
   * Включить уведомления для характеристики с данными веса.
   * monitorCharacteristicForDevice — manager method, возвращает Subscription
   */
  private async startMonitoring(deviceId: string) {
    try {
      if (!this.manager) return;

      // Подписаться на обновления характеристики
      const subscription = this.manager.monitorCharacteristicForDevice(
        deviceId,
        this.serviceUUID,
        this.charUUID,
        (error: any, characteristic: any) => {
          if (error) {
            console.error('[BLE] Notify error:', error);
            this.onError(error.message || 'Ошибка чтения');
            return;
          }
          if (characteristic?.value) {
            this.handleRawValue(characteristic.value);
          }
        },
      );

      // Прочитать текущее значение
      try {
        const value = await this.manager.readCharacteristicForDevice(
          deviceId,
          this.serviceUUID,
          this.charUUID,
        );
        if (value?.value) {
          this.handleRawValue(value.value);
        }
      } catch {
        // read may fail, monitor will catch updates
      }

      console.log(`[BLE] Monitoring: ${this.serviceUUID}/${this.charUUID}`);
    } catch (err) {
      console.warn('[BLE] Monitor warning:', err);
    }
  }

  /**
   * Обработка сырых данных из BLE-характеристики.
   * react-native-ble-plx возвращает base64-строку.
   */
  private handleRawValue(base64Value: string) {
    try {
      const rawString = base64ToString(base64Value);
      console.log(`[BLE] Raw: "${rawString}" (len=${rawString.length})`);
      this.onDataReceived(rawString, null);
    } catch (err) {
      console.error('[BLE] Decode error:', err);
    }
  }

  // ==================== Disconnect ====================

  /**
   * Отключение от устройства и очистка ресурсов.
   */
  async disconnect(): Promise<void> {
    if (!this.connectedDevice || !this.manager) return;
    const deviceId = this.connectedDevice.id;
    const deviceName = this.connectedDevice.name || deviceId;

    try {
      // Отписаться от события отключения
      if (this.disconnectSubscription) {
        this.disconnectSubscription.remove();
        this.disconnectSubscription = null;
      }

      // Разорвать соединение
      if (this.manager) {
        await this.manager.cancelDeviceConnection(deviceId).catch(() => {});
      }

      console.log(`[BLE] Disconnected: ${deviceName}`);
      this.connectedDevice = null;
      this.onDisconnected(deviceId);
      logger.info('connection', `Отключено от ${deviceName}`);
    } catch (err) {
      console.warn('[BLE] Disconnect error:', err);
      this.connectedDevice = null;
      this.onDisconnected(deviceId);
    }
  }

  // ==================== Manual Read/Write ====================

  /**
   * Однократное чтение данных (если monitor не работает).
   */
  async readCharacteristic(deviceId: string): Promise<string | null> {
    try {
      if (!this.manager) return null;
      const char = await this.manager.readCharacteristicForDevice(
        deviceId,
        this.serviceUUID,
        this.charUUID,
      );
      if (!char?.value) return null;
      return base64ToString(char.value);
    } catch (err) {
      console.error('[BLE] Read error:', err);
      return null;
    }
  }

  /**
   * Записать команду в characteristic (для некоторых весов требуется команда "прочитай вес").
   */
  async writeCharacteristic(deviceId: string, base64Data: string): Promise<boolean> {
    try {
      if (!this.manager) return false;
      await this.manager.writeCharacteristicWithResponseForDevice(
        deviceId,
        this.serviceUUID,
        this.charUUID,
        base64Data,
      );
      return true;
    } catch (err) {
      console.error('[BLE] Write error:', err);
      return false;
    }
  }

  // ==================== Cleanup ====================

  /**
   * Полная очистка — вызывать при уничтожении приложения.
   */
  destroy() {
    this.stopScan();
    this.disconnect().catch(() => {});

    if (this.stateSubscription) {
      this.stateSubscription.remove();
      this.stateSubscription = null;
    }
    if (this.disconnectSubscription) {
      this.disconnectSubscription.remove();
      this.disconnectSubscription = null;
    }

    this.callbacks = {};
    if (this.manager) {
      this.manager.destroy().catch(() => {});
      this.manager = null;
    }
  }

  // ==================== Getters ====================

  get isConnected(): boolean {
    return this.connectedDevice !== null;
  }

  getConnectedDeviceId(): string | null {
    return this.connectedDevice?.id ?? null;
  }

  getServiceUuids(): { service: string; characteristic: string } {
    return { service: this.serviceUUID, characteristic: this.charUUID };
  }
}

export const bleService = new BleService();
