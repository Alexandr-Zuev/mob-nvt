import { Platform, PermissionsAndroid, NativeEventEmitter, EmitterSubscription } from 'react-native';
import BleManager, { Peripheral } from 'react-native-ble-manager';
import { logger } from '../database/Database';
import { BLE_SERVICE_UUID, BLE_CHAR_UUID } from '../../constants/bleUuids';
import { parseWeightFromBLE } from '../../utils/base64';
import { requestBlePermissions } from '../../utils/blePermissions';

const bleEmitter = new NativeEventEmitter(BleManager as any);

// ═══════════════════════════════════════════════════════
//  UUID сервисов и характеристик (совместимо с ESP32 / Aranacorp)
// ═══════════════════════════════════════════════════════
const DEFAULT_SERVICE_UUID = BLE_SERVICE_UUID;
const DEFAULT_CHAR_UUID = BLE_CHAR_UUID;

// Параметры сканирования
const SCAN_DURATION_SECONDS = 5;

// parseWeightFromBLE теперь импортируется из '../../utils/base64'

export interface BleCallbacks {
  onDeviceFound: (device: any) => void;
  onConnected: (device: any) => void;
  onDisconnected: (deviceId: string) => void;
  onDataReceived: (rawData: string, weight: number | null) => void;
  onError: (error: string) => void;
}

export class BleService {
  private connectedDevice: Peripheral | null = null;
  private serviceUUID: string = DEFAULT_SERVICE_UUID;
  private charUUID: string = DEFAULT_CHAR_UUID;
  private isScanning: boolean = false;
  private scanUnsub: EmitterSubscription | null = null;
  private valueUnsub: EmitterSubscription | null = null;

  // Для фоллбэка опроса
  private pollingInterval: ReturnType<typeof setInterval> | null = null;

  // Callbacks
  private callbacks: Partial<BleCallbacks> = {};

  constructor() {
    this.initBLE();
  }

  /**
   * Инициализация BLE Manager при старте
   */
  private async initBLE() {
    try {
      await BleManager.start({ showAlert: false });
      console.log('[BLE] Manager started');
      logger.info('system', 'BLE Manager инициализирован');
    } catch (err) {
      console.error('[BLE] Init error:', err);
      logger.error('system', 'Ошибка инициализации BLE Manager');
    }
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

  async checkPermissions(): Promise<boolean> {
    return requestBlePermissions();
  }

  // ==================== Scan ====================

  async startScan(nameFilter?: string): Promise<boolean> {
    const hasPermission = await this.checkPermissions();
    if (!hasPermission) {
      const msg = 'Нет разрешений Bluetooth';
      this.onError(msg);
      logger.warn('connection', msg);
      return false;
    }

    try {
      // Останавливаем предыдущее сканирование
      await this.stopScan();

      // Подписываемся на событие обнаружения устройств
      this.scanUnsub = bleEmitter.addListener(
        'BleManagerDiscoverPeripheral',
        (data: any) => {
          const peripheral: Peripheral = data.peripheral || data;

          // Фильтр по имени
          if (
            nameFilter &&
            peripheral.name &&
            !peripheral.name.toLowerCase().includes(nameFilter.toLowerCase())
          ) {
            return;
          }

          const device = {
            id: peripheral.id,
            name: peripheral.name || null,
            rssi: peripheral.rssi ?? null,
            advertising: peripheral.advertising,
          };

          this.onDeviceFound(device);
        }
      );

      // Запускаем сканирование
      await BleManager.scan();
      this.isScanning = true;

      logger.info(
        'connection',
        `Сканирование запущено${nameFilter ? ` (фильтр: ${nameFilter})` : ''}`
      );
      return true;
    } catch (err) {
      const msg = `Ошибка сканирования: ${err}`;
      this.onError(msg);
      logger.error('connection', msg);
      return false;
    }
  }

  async stopScan() {
    try {
      if (this.isScanning) {
        await BleManager.stopScan();
        this.isScanning = false;
      }
      if (this.scanUnsub) {
        this.scanUnsub?.remove();
        this.scanUnsub = null;
      }
    } catch (err) {
      console.error('[BLE] Stop scan error:', err);
    }
  }

  // ==================== Connect ====================

  async connect(device: Peripheral | any): Promise<boolean> {
    try {
      // Останавливаем сканирование
      await this.stopScan();

      // Отключаемся от предыдущего устройства
      if (this.connectedDevice) {
        await this.disconnect().catch(() => {});
      }

      const deviceId = device.id;
      logger.info('connection', `Подключение к ${device.name || deviceId}...`);

      // Подключаемся
      await BleManager.connect(deviceId);
      console.log(`[BLE] Connected to ${device.name || deviceId}`);

      // Получаем информацию о сервисах устройства
      try {
        const deviceInfo = await BleManager.retrieveServices(deviceId);
        console.log('[BLE] Device services:', deviceInfo.services);

        // Автоматически ищем характеристики весов
        this.autoDiscoverCharacteristics(deviceInfo);
      } catch (discoverErr) {
        console.warn('[BLE] Discover warning:', discoverErr);
      }

      // Сохраняем текущее устройство
      this.connectedDevice = device as Peripheral;

      // Подписываемся на обновления значения характеристики
      this.startMonitoring(deviceId);

      // Подписываемся на событие отключения
      this.setupDisconnectListener(deviceId);

      this.onConnected(device);
      logger.info('connection', `Подключено к ${device.name || deviceId}`);
      return true;
    } catch (err) {
      const msg = `Ошибка подключения: ${err}`;
      this.onError(msg);
      logger.error('connection', msg);
      return false;
    }
  }

  /**
   * Автоматическое обнаружение характеристик весов из списка сервисов
   */
  private autoDiscoverCharacteristics(deviceInfo: any) {
    if (!deviceInfo?.services) return;

    for (const service of deviceInfo.services) {
      const chars = service.characteristics || [];
      for (const char of chars) {
        const properties = char.properties || '';
        // Ищем characteristic с свойствами Notify/Indicate
        if (
          properties.includes('Notify') ||
          properties.includes('Indicate')
        ) {
          this.serviceUUID = service.uuid;
          this.charUUID = char.uuid;
          console.log(`[BLE] Auto-discovered: ${this.serviceUUID}/${this.charUUID}`);
          return;
        }
      }
    }

    // Fallback: берём первый сервис и первую характеристику
    if (deviceInfo.services.length > 0) {
      const firstService = deviceInfo.services[0];
      if (firstService.characteristics?.length > 0) {
        this.serviceUUID = firstService.uuid;
        this.charUUID = firstService.characteristics[0].uuid;
        console.log(`[BLE] Fallback: ${this.serviceUUID}/${this.charUUID}`);
      }
    }
  }

  /**
   * Подписка на событие отключения устройства
   */
  private setupDisconnectListener(deviceId: string) {
    this.valueUnsub = bleEmitter.addListener('BleManagerStopScan', () => {
      console.log(`[BLE] Scan stopped for ${deviceId}`);
    });
  }

  /**
    * Включить мониторинг характеристики с данными веса
    */
    private async startMonitoring(deviceId: string) {
      if (this.valueUnsub) {
        this.valueUnsub?.remove();
      }

      this.valueUnsub = bleEmitter.addListener(
        'BleManagerDidUpdateValueForCharacteristic',
        (data: any) => {
          if (data.peripheralId === deviceId) {
            this.handleRawValue(data.value);
          }
        }
      );

      // ВАЖНО: подписываемся на уведомления (notify/indicate), иначе данные не придут автоматически
      try {
        await BleManager.startNotification(deviceId, this.serviceUUID, this.charUUID);
        console.log(`[BLE] Notifications started: ${this.serviceUUID}/${this.charUUID}`);
      } catch (err) {
        console.warn('[BLE] startNotification failed:', err);
        // Фоллбэк: периодический опрос
        this.startPollingFallback(deviceId);
      }

      // Также читаем текущее значение
      this.readWeightData(deviceId).catch(() => {});

      console.log(`[BLE] Monitoring: ${this.serviceUUID}/${this.charUUID}`);
    }

  /**
   * Фоллбэк: периодическое чтение, если notify не работает
   */
  private startPollingFallback(deviceId: string) {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
    }
    this.pollingInterval = setInterval(async () => {
      if (!this.connectedDevice || this.connectedDevice.id !== deviceId) {
        this.stopPollingFallback();
        return;
      }
      const weight = await this.readWeightData(deviceId);
      if (weight !== null) {
        this.onDataReceived(`${weight}`, weight);
      }
    }, 1000);
  }

  private stopPollingFallback() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  /**
   * Обработка сырых данных из BLE-характеристики
   */
  private handleRawValue(rawData: any) {
    try {
      const weight = parseWeightFromBLE(rawData);
      const rawString = typeof rawData === 'string' ? rawData : String(rawData);
      this.onDataReceived(rawString, weight);
    } catch (err) {
      console.error('[BLE] Decode error:', err);
    }
  }

  // ==================== Disconnect ====================

  async disconnect(): Promise<void> {
    if (!this.connectedDevice) return;

    const deviceId = this.connectedDevice.id;
    const deviceName = this.connectedDevice.name || deviceId;

    try {
      // Отписываемся от мониторинга
      if (this.valueUnsub) {
        this.valueUnsub?.remove();
        this.valueUnsub = null;
      }
      this.stopPollingFallback();

      // Останавливаем уведомления
      try {
        await BleManager.stopNotification(deviceId, this.serviceUUID, this.charUUID);
      } catch (e) {
        console.warn('[BLE] stopNotification warning:', e);
      }

      // Разрываем соединение
      await BleManager.disconnect(deviceId, true);
      console.log(`[BLE] Disconnected: ${deviceName}`);

      this.connectedDevice = null;
      this.onDisconnected(deviceId);
      logger.info('connection', `Отключено от ${deviceName}`);
    } catch (err) {
      console.warn('[BLE] Disconnect error:', err);
      this.connectedDevice = null;
      this.stopPollingFallback();
      this.onDisconnected(deviceId);
    }
  }

  // ==================== Read / Write ====================

  async readWeightData(deviceId: string): Promise<number | null> {
    try {
      const rawValue = await BleManager.read(
        deviceId,
        this.serviceUUID,
        this.charUUID
      );
      const weight = parseWeightFromBLE(rawValue);
      return weight;
    } catch (err) {
      console.warn('[BLE] Read warning:', err);
      return null;
    }
  }

  async readCharacteristic(deviceId: string): Promise<string | null> {
    try {
      const rawValue = await BleManager.read(
        deviceId,
        this.serviceUUID,
        this.charUUID
      );
      return typeof rawValue === 'string' ? rawValue : JSON.stringify(rawValue);
    } catch (err) {
      console.error('[BLE] Read error:', err);
      return null;
    }
  }

  async writeCharacteristic(
    deviceId: string,
    data: string | number
  ): Promise<boolean> {
    try {
      // Конвертируем данные в массив байт (вместо Buffer)
      const str = String(data);
      const bytes: number[] = [];
      for (let i = 0; i < str.length; i++) {
        bytes.push(str.charCodeAt(i) & 0xff);
      }
      await BleManager.write(
        deviceId,
        this.serviceUUID,
        this.charUUID,
        bytes
      );
      return true;
    } catch (err) {
      console.error('[BLE] Write error:', err);
      return false;
    }
  }

  // ==================== Cleanup ====================

  destroy() {
    this.stopScan();
    this.disconnect().catch(() => {});

    if (this.valueUnsub) {
      this.valueUnsub?.remove();
      this.valueUnsub = null;
    }

    this.callbacks = {};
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