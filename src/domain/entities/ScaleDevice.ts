export type DeviceType = 'ble' | 'classic' | 'wifi';

export interface ScaleDevice {
  id: string;         // MAC-адрес для classic, ID для ble, IP для wifi
  name: string;
  type: DeviceType;
  rssi?: number;
  isConnected: boolean;
  isFavorite: boolean;
  lastConnected?: number;
  rfcommChannel?: number;  // Для Classic Bluetooth
  wifiPort?: number;        // Для Wi-Fi
  wifiIp?: string;          // Для Wi-Fi (дублирование id)
}