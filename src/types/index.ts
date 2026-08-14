// Cargo status types
export type CargoStatus = 'normal' | 'warning' | 'overload';

// Data source type
export type DataSourceType = 'mock' | 'bluetooth';

// Bluetooth device interface (Classic / SPP)
export interface BluetoothDevice {
  id: string;           // MAC-адрес
  name: string | null;
  rssi: number | null;
  isConnected: boolean;
  isPaired?: boolean;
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
