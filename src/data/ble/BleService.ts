/**
 * BLE Service — полностью переписанный слой работы с Bluetooth Low Energy
 * Базируется на react-native-ble-plx (v3+)
 *
 * Документация: https://dotintent.github.io/react-native-ble-plx/
 * Исходники: https://github.com/dotintent/react-native-ble-plx
 *
 * Архитектура:
 *   BleService (публичный API)
 *     -> BlePlxAdapter (обёртка над react-native-ble-plx)
 *       -> BleManager (из библиотеки)
 */

import { Platform, PermissionsAndroid } from "react-native";
import { BleManager, Device, Characteristic, Subscription } from "react-native-ble-plx";
import { logger } from "../database/Database";
import { BLE_SERVICE_UUID, BLE_CHAR_UUID } from "../../constants/bleUuids";
import { parseWeightFromBLE } from "../../utils/base64";

// ─── Константы ───────────────────────────────────────────────

const DEFAULT_SERVICE_UUID = BLE_SERVICE_UUID;
const DEFAULT_CHAR_UUID = BLE_CHAR_UUID;

// ─── Типы ────────────────────────────────────────────────────

/** BLE-устройство для внешнего API. Совместимо с ScaleDevice */
export interface BlePeripheral {
  id: string;
  name: string | null;
  rssi: number | null;
  advertising: Record<string, any>;
  isConnected?: boolean;
  state?: string;
}

/** Колбэки событий BLE */
export interface BleCallbacks {
  onDeviceFound: (device: BlePeripheral) => void;
  onConnected: (device: BlePeripheral) => void;
  onDisconnected: (deviceId: string) => void;
  onDataReceived: (rawData: string, weight: number | null) => void;
  onError: (error: string) => void;
}

/** Результат auto-discover UUID */
interface DiscoveredUuids {
  serviceUUID: string;
  characteristicUUID: string;
}


// ═══════════════════════════════════════════════════════════════
//  BlePlxAdapter — тонкая обёртка над react-native-ble-plx
// ═══════════════════════════════════════════════════════════════

class BlePlxAdapter {
  private manager: BleManager | null = null;
  private stateSubscription: Subscription | null = null;
  private currentState: string = "Unknown";

  init() {
    if (this.manager) return;
    this.manager = new BleManager();
  }

  onStateChange(callback: (state: string) => void): Subscription {
    if (!this.manager) throw new Error("BlePlxAdapter not initialized");
    this.stateSubscription = this.manager.onStateChange((state) => {
      this.currentState = state;
      callback(state);
    }, true);
    return this.stateSubscription;
  }

  startDeviceScan(
    serviceUUIDs: string[] | null,
    listener: (error: Error | null, device: Device | null) => void
  ): Promise<void> {
    if (!this.manager) throw new Error("BlePlxAdapter not initialized");
    return this.manager.startDeviceScan(serviceUUIDs, null, listener);
  }

  async stopDeviceScan(): Promise<void> {
    if (!this.manager) return;
    try {
      await this.manager.stopDeviceScan();
    } catch {
      /* already stopped */
    }
  }

  async connectToDevice(deviceId: string): Promise<Device> {
    if (!this.manager) throw new Error("BlePlxAdapter not initialized");
    return this.manager.connectToDevice(deviceId);
  }

  async cancelDeviceConnection(deviceId: string): Promise<void> {
    if (!this.manager) return;
    try {
      await this.manager.cancelDeviceConnection(deviceId);
    } catch {
      /* ignore disconnect errors */
    }
  }

  onDeviceDisconnected(
    deviceId: string,
    listener: (error: Error | null, device: Device | null) => void
  ): Subscription {
    if (!this.manager) throw new Error("BlePlxAdapter not initialized");
    return this.manager.onDeviceDisconnected(deviceId, listener);
  }

  async destroy(): Promise<void> {
    try {
      this.stateSubscription?.remove();
      this.stateSubscription = null;
      if (this.manager) {
        await this.manager.destroy();
        this.manager = null;
      }
    } catch {
      /* ignore */
    }
  }

  getState(): string {
    return this.currentState;
  }

  get isDestroyed(): boolean {
    return this.manager === null;
  }
}


// ═══════════════════════════════════════════════════════════════
//  DeviceManager — управление одним подключённым устройством
// ═══════════════════════════════════════════════════════════════

class DeviceManager {
  private device: Device | null = null;
  private serviceUUID: string = DEFAULT_SERVICE_UUID;
  private charUUID: string = DEFAULT_CHAR_UUID;

  private notificationSubscription: Subscription | null = null;
  private disconnectionSubscription: Subscription | null = null;
  private pollingInterval: ReturnType<typeof setInterval> | null = null;

  private callbacks: Partial<BleCallbacks> = {};

  // ─── Callbacks ──────────────────────────────────────────────

  setCallbacks(cb: Partial<BleCallbacks>) {
    this.callbacks = cb;
  }

  notifyDeviceFound(device: BlePeripheral) {
    this.callbacks.onDeviceFound?.(device);
  }

  notifyConnected(device: BlePeripheral) {
    this.callbacks.onConnected?.(device);
  }

  notifyDisconnected(deviceId: string) {
    this.callbacks.onDisconnected?.(deviceId);
  }

  notifyDataReceived(rawData: string, weight: number | null) {
    this.callbacks.onDataReceived?.(rawData, weight);
  }

  notifyError(error: string) {
    this.callbacks.onError?.(error);
  }

  // ─── Connect ────────────────────────────────────────────────

  async connect(peripheral: BlePeripheral): Promise<boolean> {
    try {
      logger.info("connection", `Подключение к ${peripheral.name || peripheral.id}...`);

      // Step 1: Connect
      const connectedDevice = await BlePlxAdapterInstance.connectToDevice(peripheral.id);
      this.device = connectedDevice;

      // Step 2: Discover services & characteristics
      const discoveredDevice = await connectedDevice.discoverAllServicesAndCharacteristics();
      this.device = discoveredDevice;

      // Step 3: Auto-discover UUID for weight characteristic
      this.autoDiscoverCharacteristics(discoveredDevice);

      // Step 4: Listen for disconnection
      this.setupDisconnectionListener(peripheral.id);

      // Step 5: Start monitoring data
      await this.startMonitoring();

      // Step 6: Notify
      this.notifyConnected({
        id: peripheral.id,
        name: peripheral.name,
        rssi: peripheral.rssi,
        advertising: (peripheral as any).advertising || {},
        isConnected: true,
      });

      logger.info("connection", `Подключено к ${peripheral.name || peripheral.id}`);
      return true;
    } catch (err: any) {
      const msg = `Ошибка подключения: ${err?.message || String(err)}`;
      this.notifyError(msg);
      logger.error("connection", msg);
      return false;
    }
  }

  /** Автоматически ищем характеристику с Notify/Indicate */
  private async autoDiscoverCharacteristics(device: Device) {
    // device.services() — метод, возвращающий Promise<Service[]>
    const allServices = await device.services();

    for (const service of allServices) {
      const chars = await service.characteristics();
      for (const char of chars) {
        // properties — не в типе Characteristic, но доступно на рантайме
        const props = (char as any).properties || [];
        if (props.includes("Notify") || props.includes("Indicate")) {
          this.serviceUUID = service.uuid;
          this.charUUID = char.uuid;
          console.log(`[BLE] Auto-discovered: ${this.serviceUUID}/${this.charUUID}`);
          return;
        }
      }
    }

    // Fallback: first service, first characteristic
    if (allServices.length > 0) {
      const firstService = allServices[0];
      const firstChars = await firstService.characteristics();
      if (firstChars.length > 0) {
        this.serviceUUID = firstService.uuid;
        this.charUUID = firstChars[0].uuid;
        console.log(`[BLE] Fallback: ${this.serviceUUID}/${this.charUUID}`);
      }
    }
  }

  /** Подписка на событие отключения от OS */
  private setupDisconnectionListener(deviceId: string) {
    this.disconnectionSubscription = BlePlxAdapterInstance.onDeviceDisconnected(
      deviceId,
      (error) => {
        if (error) console.warn("[BLE] Disconnection error:", error.message);
        logger.info("connection", `Устройство отключено: ${deviceId}`);
        this.cleanup();
        this.notifyDisconnected(deviceId);
      }
    );
  }

  // ─── Monitor Data ───────────────────────────────────────────

  private async startMonitoring() {
    if (!this.device) return;

    try {
      // Read current value first
      const charValue = await this.device.readCharacteristicForService(
        this.serviceUUID,
        this.charUUID
      );
      if (charValue?.value) {
        const weight = parseWeightFromBLE(charValue.value);
        this.notifyDataReceived(charValue.value, weight);
      }

      // Start notification monitoring
      this.notificationSubscription =
        this.device.monitorCharacteristicForService(
          this.serviceUUID,
          this.charUUID,
          (error, characteristic) => {
            if (error) {
              console.error("[BLE] Monitor error:", error.message);
              return;
            }
            if (characteristic?.value) {
              const weight = parseWeightFromBLE(characteristic.value);
              this.notifyDataReceived(characteristic.value, weight);
            }
          }
        );

      console.log(`[BLE] Monitoring: ${this.serviceUUID}/${this.charUUID}`);
    } catch (err) {
      console.warn("[BLE] startMonitoring failed, using polling fallback:", err);
      this.startPollingFallback();
    }
  }

  // ─── Polling Fallback ───────────────────────────────────────

  private startPollingFallback() {
    this.stopPollingFallback();
    this.pollingInterval = setInterval(async () => {
      try {
        const weight = await this.readWeightData();
        if (weight !== null) {
          this.notifyDataReceived(String(weight), weight);
        }
      } catch {
        /* ignore */
      }
    }, 1000);
  }

  private stopPollingFallback() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  // ─── Disconnect ─────────────────────────────────────────────

  async disconnect(): Promise<void> {
    const deviceId = this.device?.id ?? null;
    const deviceName = this.device?.name ?? deviceId;

    this.cleanup();

    if (deviceId && !BlePlxAdapterInstance.isDestroyed) {
      await BlePlxAdapterInstance.cancelDeviceConnection(deviceId);
    }

    this.device = null;
    if (deviceName) {
      this.notifyDisconnected(deviceId!);
    }
    logger.info("connection", `Отключено от ${deviceName}`);
  }

  /** Полная очистка подписок */
  private cleanup() {
    this.notificationSubscription?.remove();
    this.notificationSubscription = null;
    this.disconnectionSubscription?.remove();
    this.disconnectionSubscription = null;
    this.stopPollingFallback();
  }

  // ─── Read / Write ───────────────────────────────────────────

  async readWeightData(): Promise<number | null> {
    if (!this.device) return null;
    try {
      const charValue = await this.device.readCharacteristicForService(
        this.serviceUUID,
        this.charUUID
      );
      return parseWeightFromBLE(charValue?.value);
    } catch (err) {
      console.warn("[BLE] Read warning:", err);
      return null;
    }
  }

  async readCharacteristic(): Promise<string | null> {
    const weight = await this.readWeightData();
    return weight !== null ? String(weight) : null;
  }

  async writeCharacteristic(data: string | number): Promise<boolean> {
    if (!this.device) return false;
    try {
      await this.device.writeCharacteristicWithResponseForService(
        this.serviceUUID,
        this.charUUID,
        String(data)
      );
      return true;
    } catch (err) {
      console.error("[BLE] Write error:", err);
      return false;
    }
  }

  // ─── Getters ────────────────────────────────────────────────

  get isConnected(): boolean {
    return this.device !== null;
  }

  getConnectedDeviceId(): string | null {
    return this.device?.id ?? null;
  }

  getServiceUuids(): DiscoveredUuids {
    return {
      serviceUUID: this.serviceUUID,
      characteristicUUID: this.charUUID,
    };
  }

  setServiceUuids(service: string, characteristic: string) {
    this.serviceUUID = service;
    this.charUUID = characteristic;
  }

  destroy() {
    this.cleanup();
    this.disconnect().catch(() => {});
    this.device = null;
    this.callbacks = {};
  }
}

// ═══════════════════════════════════════════════════════════════
//  BleService — публичный API для остального приложения
// ═══════════════════════════════════════════════════════════════

export class BleService {
  private deviceManager = new DeviceManager();
  private isScanning: boolean = false;
  private scanListener: ((error: Error | null, device: Device | null) => void) | null = null;

  constructor() {
    BlePlxAdapterInstance.init();
    this.initBluetoothStateListener();
  }

  // ─── Callbacks ──────────────────────────────────────────────

  setCallbacks(cb: Partial<BleCallbacks>) {
    this.deviceManager.setCallbacks(cb);
  }

  setServiceUuids(service: string, characteristic: string) {
    this.deviceManager.setServiceUuids(service, characteristic);
  }

  // ─── Permissions ────────────────────────────────────────────

  async checkPermissions(): Promise<boolean> {
    if (Platform.OS !== "android") return true;

    try {
      if (Platform.Version >= 31) {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
        return Object.values(granted).every(
          (v) =>
            v === PermissionsAndroid.RESULTS.GRANTED ||
            v === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
        );
      } else {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: "Bluetooth Permission",
            message:
              "App needs location permission to scan for Bluetooth devices",
            buttonPositive: "OK",
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      }
    } catch (err) {
      console.error("[BLE] Permission error:", err);
      return false;
    }
  }

  // ─── Bluetooth State ───────────────────────────────────────

  private initBluetoothStateListener() {
    BlePlxAdapterInstance.onStateChange((state) => {
      console.log(`[BLE] State changed: ${state}`);
    });
  }

  // ─── Scan ───────────────────────────────────────────────────

  async startScan(nameFilter?: string): Promise<boolean> {
    // Check permissions
    const hasPermission = await this.checkPermissions();
    if (!hasPermission) {
      this.deviceManager.notifyError("Нет разрешений Bluetooth");
      logger.warn("connection", "Нет разрешений Bluetooth");
      return false;
    }

    // Check Bluetooth is on
    const state = BlePlxAdapterInstance.getState();
    if (state !== "PoweredOn") {
      this.deviceManager.notifyError(`Bluetooth выключен (состояние: ${state})`);
      logger.warn("connection", `Bluetooth выключен (состояние: ${state})`);
      return false;
    }

    try {
      await this.stopScan();

      this.scanListener = (error, device) => {
        if (error) {
          console.error("[BLE] Scan error:", error.message);
          this.deviceManager.notifyError(`Ошибка сканирования: ${error.message}`);
          return;
        }

        if (device) {
          // Apply name filter
          if (
            nameFilter &&
            !(device.name ?? "").toLowerCase().includes(nameFilter.toLowerCase())
          ) {
            return;
          }

          const peripheral: BlePeripheral = {
            id: device.id,
            name: device.name,
            rssi: device.rssi,
            advertising: (device as any).advertising || {},
          };

          this.deviceManager.notifyDeviceFound(peripheral);
        }
      };

      await BlePlxAdapterInstance.startDeviceScan(
        [DEFAULT_SERVICE_UUID],
        this.scanListener
      );
      this.isScanning = true;
      logger.info(
        "connection",
        `Сканирование запущено${nameFilter ? ` (фильтр: ${nameFilter})` : ""}`
      );
      return true;
    } catch (err: any) {
      const msg = `Ошибка сканирования: ${err?.message || String(err)}`;
      this.deviceManager.notifyError(msg);
      logger.error("connection", msg);
      return false;
    }
  }

  async stopScan() {
    try {
      if (this.isScanning) {
        await BlePlxAdapterInstance.stopDeviceScan();
        this.isScanning = false;
      }
    } catch (err) {
      console.error("[BLE] Stop scan error:", err);
    }
    this.scanListener = null;
  }

  // ─── Connect ────────────────────────────────────────────────

  async connect(peripheral: BlePeripheral): Promise<boolean> {
    await this.stopScan();

    if (this.deviceManager.isConnected) {
      await this.disconnect().catch(() => {});
    }

    return this.deviceManager.connect(peripheral);
  }

  // ─── Disconnect ─────────────────────────────────────────────

  async disconnect(): Promise<void> {
    await this.deviceManager.disconnect();
  }

  // ─── Read / Write ───────────────────────────────────────────

  async readWeightData(): Promise<number | null> {
    return this.deviceManager.readWeightData();
  }

  async readCharacteristic(): Promise<string | null> {
    return this.deviceManager.readCharacteristic();
  }

  async writeCharacteristic(data: string | number): Promise<boolean> {
    return this.deviceManager.writeCharacteristic(data);
  }

  // ─── Cleanup ────────────────────────────────────────────────

  destroy() {
    this.stopScan();
    this.deviceManager.destroy();
  }

  // ─── Getters ────────────────────────────────────────────────

  get isConnected(): boolean {
    return this.deviceManager.isConnected;
  }

  getConnectedDeviceId(): string | null {
    return this.deviceManager.getConnectedDeviceId();
  }

  getServiceUuids(): { service: string; characteristic: string } {
    const uuids = this.deviceManager.getServiceUuids();
    return {
      service: uuids.serviceUUID,
      characteristic: uuids.characteristicUUID,
    };
  }
}

// ═══════════════════════════════════════════════════════════════
//  Singletons
// ═══════════════════════════════════════════════════════════════

const BlePlxAdapterInstance = new BlePlxAdapter();

export const bleService = new BleService();


