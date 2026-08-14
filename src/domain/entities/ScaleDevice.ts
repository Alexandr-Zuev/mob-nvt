export type DeviceType = 'ble' | 'classic';

export interface ScaleDevice {
  id: string;         // MAC-адрес для classic, ID для ble
  name: string;
  type: DeviceType;
  rssi?: number;
  isConnected: boolean;
  isFavorite: boolean;
  lastConnected?: number;
  rfcommChannel?: number;  // Для Classic Bluetooth
}