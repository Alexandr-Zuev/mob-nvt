export type WeighingMode = 'manual' | 'auto' | 'interval';
export type WeighingStatus = 'saved' | 'pending' | 'error';
export type WeightUnit = 'kg' | 't';

export interface Weighing {
  id: string;
  weight: number;
  unit: WeightUnit;
  timestamp: number;
  mode: WeighingMode;
  cargoName: string;
  sender: string;
  receiver: string;
  notes: string;
  protocol: 1 | 2 | 3;
  status: WeighingStatus;
  deviceId: string;
  deviceName: string;
  rawData: string;
  createdAt: number;
}