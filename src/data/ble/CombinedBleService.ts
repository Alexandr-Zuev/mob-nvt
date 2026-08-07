import { Platform, PermissionsAndroid } from 'react-native';
import { logger } from '../database/Database';
import { BleService, bleService } from './BleService';
import { BlePlxService, blePlxService } from './BlePlxService';
import { ScaleDevice } from '../../domain/entities/ScaleDevice';
import { BLE_SERVICE_UUID, BLE_CHAR_UUID } from '../../constants/bleUuids';

// ═══════════════════════════════════════════════════════
//  Combined BLE Service with fallback support
// ═══════════════════════════════════════════════════════

export interface BleCallbacks {
  onDeviceFound: (device: any) => void;
  onConnected: (device: any) => void;
  onDisconnected: (deviceId: string) => void;
  onDataReceived: (rawData: string, weight: number | null) => void;
  onError: (error: string) => void;
}

export enum BleBackend {
  BLE_MANAGER = 'ble-manager',
  BLE_PLX = 'ble-plx',
}

export class CombinedBleService {
  private primaryService: BleService;
  private fallbackService: BlePlxService;
  private activeBackend: BleBackend = BleBackend.BLE_MANAGER;
  private callbacks: Partial<BleCallbacks> = {};
  private isUsingFallback = false;

  constructor() {
    this.primaryService = bleService;
    this.fallbackService = blePlxService;
  }

  // ==================== Callbacks ====================

  setCallbacks(cb: Partial<BleCallbacks>) {
    this.callbacks = cb;
    
    // Forward callbacks to both services
    const wrappedCallbacks = {
      onDeviceFound: (device: any) => cb.onDeviceFound?.(device),
      onConnected: (device: any) => cb.onConnected?.(device),
      onDisconnected: (deviceId: string) => cb.onDisconnected?.(deviceId),
      onDataReceived: (rawData: string, weight: number | null) => cb.onDataReceived?.(rawData, weight),
      onError: (error: string) => cb.onError?.(error),
    };

    this.primaryService.setCallbacks(wrappedCallbacks);
    this.fallbackService.setCallbacks(wrappedCallbacks);
  }

  setServiceUuids(service: string, characteristic: string) {
    this.primaryService.setServiceUuids(service, characteristic);
    this.fallbackService.setServiceUuids(service, characteristic);
  }

  // ==================== Permissions ====================

  async checkPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;

    try {
      // Check primary service permissions
      const primaryResult = await this.primaryService.checkPermissions();
      if (primaryResult) return true;

      // If primary fails, try fallback
      return await this.fallbackService.checkPermissions();
    } catch (err) {
      console.error('[CombinedBLE] Permission error:', err);
      return false;
    }
  }

  // ==================== Scan ====================

  async startScan(nameFilter?: string): Promise<boolean> {
    if (this.activeBackend === BleBackend.BLE_MANAGER) {
      const success = await this.primaryService.startScan(nameFilter);
      if (!success && !this.isUsingFallback) {
        console.log('[CombinedBLE] Primary scan failed, trying fallback...');
        return this.tryFallbackScan(nameFilter);
      }
      return success;
    } else {
      return this.fallbackService.startScan(nameFilter);
    }
  }

  private async tryFallbackScan(nameFilter?: string): Promise<boolean> {
    this.isUsingFallback = true;
    this.activeBackend = BleBackend.BLE_PLX;
    logger.warn('connection', 'Переключение на fallback BLE (ble-plx)');
    return this.fallbackService.startScan(nameFilter);
  }

  async stopScan() {
    await this.primaryService.stopScan();
    await this.fallbackService.stopScan();
  }

  // ==================== Connect ====================

  /**
   * Подключение к устройству. Принимает реальное устройство из результатов сканирования
   * (с advertising, servicesCache, rssi) для корректной работы нативного модуля.
   */
  async connect(device: any): Promise<boolean> {
    if (this.activeBackend === BleBackend.BLE_MANAGER) {
      const success = await this.primaryService.connect(device);
      if (!success && !this.isUsingFallback) {
        console.log('[CombinedBLE] Primary connect failed, trying fallback...');
        return this.tryFallbackConnect(device);
      }
      return success;
    } else {
      // Для ble-plx тоже передаём реальное устройство из скана
      return this.fallbackService.connect(device);
    }
  }

  private async tryFallbackConnect(device: any): Promise<boolean> {
    this.isUsingFallback = true;
    this.activeBackend = BleBackend.BLE_PLX;
    logger.warn('connection', 'Переключение на fallback BLE (ble-plx) для подключения');
    return this.fallbackService.connect(device);
  }

  // ==================== Disconnect ====================

  async disconnect(): Promise<void> {
    if (this.activeBackend === BleBackend.BLE_MANAGER) {
      await this.primaryService.disconnect();
    } else {
      await this.fallbackService.disconnect();
    }
  }

  // ==================== Read / Write ====================

  async readWeightData(deviceId: string): Promise<number | null> {
    if (this.activeBackend === BleBackend.BLE_MANAGER) {
      return this.primaryService.readWeightData(deviceId);
    } else {
      return this.fallbackService.readWeightData(deviceId);
    }
  }

  async writeCharacteristic(deviceId: string, data: string | number): Promise<boolean> {
    if (this.activeBackend === BleBackend.BLE_MANAGER) {
      return this.primaryService.writeCharacteristic(deviceId, data);
    } else {
      return this.fallbackService.writeCharacteristic(deviceId, data);
    }
  }

  // ==================== Cleanup ====================

  destroy() {
    this.primaryService.destroy();
    this.fallbackService.destroy();
    this.callbacks = {};
    this.isUsingFallback = false;
    this.activeBackend = BleBackend.BLE_MANAGER;
  }

  // ==================== Getters ====================

  get isConnected(): boolean {
    if (this.activeBackend === BleBackend.BLE_MANAGER) {
      return this.primaryService.isConnected;
    } else {
      return this.fallbackService.isConnected;
    }
  }

  getConnectedDeviceId(): string | null {
    if (this.activeBackend === BleBackend.BLE_MANAGER) {
      return this.primaryService.getConnectedDeviceId();
    } else {
      return this.fallbackService.getConnectedDeviceId();
    }
  }

  getActiveBackend(): BleBackend {
    return this.activeBackend;
  }

  isUsingFallbackBackend(): boolean {
    return this.isUsingFallback;
  }

  resetToPrimary() {
    this.activeBackend = BleBackend.BLE_MANAGER;
    this.isUsingFallback = false;
  }
}

export const combinedBleService = new CombinedBleService();
