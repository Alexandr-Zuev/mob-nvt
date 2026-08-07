export type DeviceType = 'ble';

export interface ScaleDevice {
  id: string;
  name: string;
  type: DeviceType;
  rssi?: number;
  isConnected: boolean;
  isFavorite: boolean;
  lastConnected?: number;
}