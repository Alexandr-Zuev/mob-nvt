/**
 * Web-заглушка для BLE-сервиса.
 * react-native-ble-plx не работает на вебе — заменяем на no-op.
 */

export interface Device {
  id: string;
  name?: string;
}

export interface BleCallbacks {
  onDeviceFound: (device: Device) => void;
  onConnected: (device: Device) => void;
  onDisconnected: (deviceId: string) => void;
  onDataReceived: (rawData: string, weight: number | null) => void;
  onError: (error: string) => void;
}

export class BleService {
  private callbacks: Partial<BleCallbacks> = {};

  setCallbacks(cb: Partial<BleCallbacks>) {
    this.callbacks = cb;
  }

  setServiceUuids(_service: string, _characteristic: string) {}

  async checkPermissions(): Promise<boolean> { return false; }
  async startScan(_nameFilter?: string): Promise<boolean> { return false; }
  stopScan() {}
  async connect(_device: Device): Promise<boolean> { return false; }
  async disconnect(): Promise<void> {}
  async readCharacteristic(_deviceId: string): Promise<string | null> { return null; }
  async writeCharacteristic(_deviceId: string, _data: string): Promise<boolean> { return false; }
  destroy() {}

  get isConnected(): boolean { return false; }
  getConnectedDeviceId(): string | null { return null; }
  getServiceUuids(): { service: string; characteristic: string } {
    return { service: '', characteristic: '' };
  }
}

export const bleService = new BleService();
