/**
 * Web-заглушка для Wi-Fi сервиса.
 * TCP-сокеты не работают в вебе — заменяем на HTTP fetch.
 */

export interface WifiPeripheral {
  id: string;
  name: string | null;
  port: number;
  isConnected?: boolean;
  isFavorite?: boolean;
}

export interface WifiCallbacks {
  onDeviceFound: (device: WifiPeripheral) => void;
  onConnected: (device: WifiPeripheral) => void;
  onDisconnected: (deviceId: string) => void;
  onDataReceived: (rawData: string, weight: number | null) => void;
  onError: (error: string) => void;
}

export class WifiService {
  private callbacks: Partial<WifiCallbacks> = {};

  setCallbacks(cb: Partial<WifiCallbacks>) {
    this.callbacks = cb;
  }

  setServiceUuids(_service: string, _characteristic: string) {}

  async checkPermissions(): Promise<boolean> {
    return true; // В вебе разрешения не нужны
  }

  async startScan(): Promise<boolean> {
    return false;
  }

  async stopScan() {}

  async connect(_device: WifiPeripheral): Promise<boolean> {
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

  async destroy(): Promise<void> {}

  get isConnected(): boolean {
    return false;
  }

  getConnectedDeviceId(): string | null {
    return null;
  }

  getServiceUuids(): { service: string; characteristic: string } {
    return { service: 'TCP', characteristic: '8080' };
  }
}

export const wifiService = new WifiService();
