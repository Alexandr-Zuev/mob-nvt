/**
 * Web-заглушка для BLE-сервиса.
 * react-native-ble-plx не работает на вебе — заменяем на no-op.
 */

export interface BlePeripheral {
  id: string;
  name: string | null;
  rssi: number | null;
  advertising: Record<string, any>;
  isConnected?: boolean;
  state?: string;
}

export interface BleCallbacks {
  onDeviceFound: (device: BlePeripheral) => void;
  onConnected: (device: BlePeripheral) => void;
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

  async checkPermissions(): Promise<boolean> {
    return false;
  }

  async startScan(_nameFilter?: string): Promise<boolean> {
    return false;
  }

  async stopScan() {}

  async connect(_device: BlePeripheral): Promise<boolean> {
    return false;
  }

  async disconnect(): Promise<void> {}

  async readWeightData(): Promise<number | null> {
    return null;
  }

  async readCharacteristic(): Promise<string | null> {
    return null;
  }

  async writeCharacteristic(_data: string | number): Promise<boolean> {
    return false;
  }

  destroy() {}

  get isConnected(): boolean {
    return false;
  }

  getConnectedDeviceId(): string | null {
    return null;
  }

  getServiceUuids(): { service: string; characteristic: string } {
    return { service: "", characteristic: "" };
  }
}

export const bleService = new BleService();
