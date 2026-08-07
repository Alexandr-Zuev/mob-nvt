import { Platform, PermissionsAndroid, BleManager as BleManagerPlx, Device as BleDevice } from 'react-native-ble-plx';
import { logger } from '../database/Database';
import { BLE_SERVICE_UUID, BLE_CHAR_UUID } from '../../constants/bleUuids';
import { parseWeightFromBLE, bytesToBase64 } from '../../utils/base64';

// ═══════════════════════════════════════════════════════
//  UUID сервисов и характеристик (совместимо с ESP32 / Aranacorp)
// ═══════════════════════════════════════════════════════
const DEFAULT_SERVICE_UUID = BLE_SERVICE_UUID;
const DEFAULT_CHAR_UUID = BLE_CHAR_UUID;

// parseWeightFromBLE теперь импортируется из '../../utils/base64'

export interface BlePlxCallbacks {
  onDeviceFound: (device: BleDevice) => void;
  onConnected: (device: BleDevice) => void;
  onDisconnected: (deviceId: string) => void;
  onDataReceived: (rawData: string, weight: number | null) => void;
  onError: (error: string) => void;
}

export class BlePlxService {
  private manager: BleManagerPlx;
  private connectedDevice: BleDevice | null = null;
  private serviceUUID: string = DEFAULT_SERVICE_UUID;
  private charUUID: string = DEFAULT_CHAR_UUID;
  private isScanning: boolean = false;
  private scanSubscription: any = null;
  private notificationSubscription: any = null;
  private callbacks: Partial<BlePlxCallbacks> = {};

  constructor() {
    this.manager = new BleManagerPlx();
  }

  // ==================== Callbacks ====================

  setCallbacks(cb: Partial<BlePlxCallbacks>) {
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
    if (Platform.OS !== 'android') return true;

    try {
      if (Platform.Version >= 31) {
        // Android 12+
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
        
        return Object.values(granted).every(
          (v) => v === PermissionsAndroid.RESULTS.GRANTED || v === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
        );
      } else {
        // Android < 12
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
      console.error('[BLE-PLX] Permission error:', err);
      return false;
    }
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
      await this.stopScan();

      this.scanSubscription = this.manager.onStateChange((state) => {
        if (state === 'PoweredOn') {
          this.manager.startDeviceScan(null, null, (error, device) => {
            if (error) {
              console.error('[BLE-PLX] Scan error:', error);
              this.onError(`Ошибка сканирования: ${error.message}`);
              return;
            }

            if (device && device.name) {
              // Фильтр по имени
              if (
                nameFilter &&
                device.name &&
                !device.name.toLowerCase().includes(nameFilter.toLowerCase())
              ) {
                return;
              }

              this.onDeviceFound(device);
            }
          });
          this.isScanning = true;
          logger.info('connection', `Сканирование запущено${nameFilter ? ` (фильтр: ${nameFilter})` : ''}`);
        } else {
          this.onError(`Bluetooth state: ${state}`);
        }
      }, true);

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
        this.manager.stopDeviceScan();
        this.isScanning = false;
      }
      if (this.scanSubscription) {
        this.scanSubscription.remove();
        this.scanSubscription = null;
      }
    } catch (err) {
      console.error('[BLE-PLX] Stop scan error:', err);
    }
  }

  // ==================== Connect ====================

  async connect(device: BleDevice): Promise<boolean> {
    try {
      await this.stopScan();

      if (this.connectedDevice) {
        await this.disconnect().catch(() => {});
      }

      logger.info('connection', `Подключение к ${device.name || device.id}...`);

      // Подключаемся к устройству
      const connectedDevice = await this.manager.connectToDevice(device.id);
      
      // Обнаруживаем сервисы
      const discoveredDevice = await connectedDevice.discoverAllServicesAndCharacteristics();
      
      // Автоматически ищем характеристики
      this.autoDiscoverCharacteristics(discoveredDevice);

      this.connectedDevice = discoveredDevice;

      // Подписываемся на уведомления
      await this.startMonitoring(device.id);

      this.onConnected(discoveredDevice);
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
   * Автоматическое обнаружение характеристик весов
   */
  private autoDiscoverCharacteristics(device: BleDevice) {
    if (!device.services) return;

    for (const service of device.services) {
      for (const char of service.characteristics) {
        const properties = char.properties || [];
        if (properties.includes('Notify') || properties.includes('Indicate')) {
          this.serviceUUID = service.uuid;
          this.charUUID = char.uuid;
          console.log(`[BLE-PLX] Auto-discovered: ${this.serviceUUID}/${this.charUUID}`);
          return;
        }
      }
    }

    // Fallback: первый сервис и первая характеристика
    if (device.services.length > 0) {
      const firstService = device.services[0];
      if (firstService.characteristics.length > 0) {
        this.serviceUUID = firstService.uuid;
        this.charUUID = firstService.characteristics[0].uuid;
        console.log(`[BLE-PLX] Fallback: ${this.serviceUUID}/${this.charUUID}`);
      }
    }
  }

  /**
   * Включить мониторинг характеристики с данными веса
   */
  private async startMonitoring(deviceId: string) {
    if (!this.connectedDevice) return;

    try {
      // Читаем текущее значение
      const characteristic = this.connectedDevice.characteristics?.find(
        (c) => c.serviceUUID === this.serviceUUID && c.uuid === this.charUUID
      );
      
      if (characteristic) {
        const value = await characteristic.read();
        const weight = parseWeightFromBLE(value.value);
        this.onDataReceived(value.value || '', weight);
      }

      // Подписываемся на уведомления
      const monitoredChar = await this.connectedDevice.monitorCharacteristicForService(
        this.serviceUUID,
        this.charUUID,
        (error, characteristic) => {
          if (error) {
            console.error('[BLE-PLX] Monitor error:', error);
            return;
          }
          if (characteristic?.value) {
            const weight = parseWeightFromBLE(characteristic.value);
            this.onDataReceived(characteristic.value, weight);
          }
        }
      );

      this.notificationSubscription = monitoredChar;
      console.log(`[BLE-PLX] Monitoring: ${this.serviceUUID}/${this.charUUID}`);
    } catch (err) {
      console.warn('[BLE-PLX] startMonitoring failed:', err);
    }
  }

  // ==================== Disconnect ====================

  async disconnect(): Promise<void> {
    if (!this.connectedDevice) return;

    const deviceId = this.connectedDevice.id;
    const deviceName = this.connectedDevice.name || deviceId;

    try {
      if (this.notificationSubscription) {
        this.notificationSubscription.remove();
        this.notificationSubscription = null;
      }

      await this.manager.cancelDeviceConnection(deviceId);
      console.log(`[BLE-PLX] Disconnected: ${deviceName}`);

      this.connectedDevice = null;
      this.onDisconnected(deviceId);
      logger.info('connection', `Отключено от ${deviceName}`);
    } catch (err) {
      console.warn('[BLE-PLX] Disconnect error:', err);
      this.connectedDevice = null;
      this.onDisconnected(deviceId);
    }
  }

  // ==================== Read / Write ====================

  async readWeightData(deviceId: string): Promise<number | null> {
    try {
      if (!this.connectedDevice) return null;

      const characteristic = this.connectedDevice.characteristics?.find(
        (c) => c.serviceUUID === this.serviceUUID && c.uuid === this.charUUID
      );
      
      if (!characteristic) return null;

      const value = await characteristic.read();
      return parseWeightFromBLE(value.value);
    } catch (err) {
      console.warn('[BLE-PLX] Read warning:', err);
      return null;
    }
  }

  async writeCharacteristic(deviceId: string, data: string | number): Promise<boolean> {
    try {
      if (!this.connectedDevice) return false;

      const characteristic = this.connectedDevice.characteristics?.find(
        (c) => c.serviceUUID === this.serviceUUID && c.uuid === this.charUUID
      );
      
      if (!characteristic) return false;

      const str = String(data);
      const base64 = bytesToBase64(new TextEncoder().encode(str));
      await characteristic.writeWithResponse(base64);
      return true;
    } catch (err) {
      console.error('[BLE-PLX] Write error:', err);
      return false;
    }
  }

  // ==================== Cleanup ====================

  destroy() {
    this.stopScan();
    this.disconnect().catch(() => {});

    if (this.manager) {
      this.manager.destroy();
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

export const blePlxService = new BlePlxService();