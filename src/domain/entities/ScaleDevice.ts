export type DeviceType = 'ble' | 'mqtt';

export interface MqttConfig {
  host: string;
  port: number;
  topic: string;
  username?: string;
  password?: string;
}

export interface ScaleDevice {
  id: string;
  name: string;
  type: DeviceType;
  rssi?: number;
  isConnected: boolean;
  isFavorite: boolean;
  lastConnected?: number;
  config?: MqttConfig;
}