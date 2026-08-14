/**
 * Web-заглушка для Bluetooth Classic сервиса.
 * react-native-ble-plx не работает на вебе — заменяем на no-op.
 */

export interface ClassicPeripheral {
  id: string;
  name: string | null;
  rssi: number | null;
  isPaired?: boolean;
  connected?: boolean;
}

export interface BluetoothClassicCallbacks {
  onDeviceFound: (device: ClassicPeripheral) => void;
  onConnected: (device: ClassicPeripheral) => void;
  onDisconnected: (deviceId: string) => void;
  onDataReceived: (rawData: string, weight: number | null) => void;
  onError: (error: string) => void;
}

export class BluetoothClassicService {
  private callbacks: Partial<BluetoothClassicCallbacks> = {};

  setCallbacks(cb: Partial<BluetoothClassicCallbacks>) {
    this.callbacks = cb;
  }

  setServiceUuids(_service: string, _characteristic: string) {}

  async checkPermissions(): Promise<boolean> {
    return false;
  }

  async startScan(): Promise<boolean> {
    return false;
  }

  async stopScan() {}

  async connect(_device: ClassicPeripheral): Promise<boolean> {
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
    return { service: 'RFCOMM', characteristic: '1' };
  }
}

export const bluetoothClassicService = new BluetoothClassicService();
