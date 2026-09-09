// Cargo status types
export type CargoStatus = 'normal' | 'warning' | 'overload';

// Data source type
export type DataSourceType = 'mock' | 'bluetooth';

// Wi-Fi device interface (TCP/IP)
export interface WifiDevice {
  id: string;           // IP-адрес
  name: string | null;
  port: number;
  isConnected: boolean;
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
  wifiDeviceId?: string;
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
