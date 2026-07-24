// Cargo status types
export type CargoStatus = 'normal' | 'warning' | 'overload';

// Data source type
export type DataSourceType = 'mock' | 'bluetooth' | 'wifi';

// Bluetooth device interface
export interface BluetoothDevice {
  id: string;
  name: string | null;
  rssi: number | null;
  isConnected: boolean;
}

// WiFi/MQTT connection config
export interface WifiConnectionConfig {
  host: string;
  port: number;
  topic: string;
  username?: string;
  password?: string;
}

// Cargo item interface
export interface CargoItem {
  id: string;
  name: string;
  weight: number; // in kg
  date: string; // ISO date string
  status: CargoStatus;
  source?: DataSourceType;
}

// App settings interface
export interface AppSettings {
  theme: 'light' | 'dark';
  notifications: boolean;
  unit: 'kg' | 't';
  dataSource: DataSourceType;
  bluetoothDeviceId?: string;
  wifiConfig?: WifiConnectionConfig;
}

// Weight summary interface
export interface WeightSummary {
  totalWeight: number;
  limit: number;
  percentage: number;
  status: CargoStatus;
}

// Query result types
export interface CargoQueryResult {
  data: CargoItem[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
}
