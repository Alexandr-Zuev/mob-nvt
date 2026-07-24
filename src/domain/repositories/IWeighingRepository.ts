import { Weighing } from '../../domain/entities/Weighing';
import { LogEntry } from '../../domain/entities/LogEntry';

export interface IWeighingRepository {
  getAll(): Promise<Weighing[]>;
  getById(id: string): Promise<Weighing | null>;
  getFiltered(filters: {
    dateFrom?: number;
    dateTo?: number;
    protocol?: number;
    deviceId?: string;
    status?: string;
    mode?: string;
    search?: string;
  }): Promise<Weighing[]>;
  insert(weighing: Weighing): Promise<void>;
  update(weighing: Weighing): Promise<void>;
  delete(id: string): Promise<void>;
  deleteAll(): Promise<void>;
  getCount(): Promise<number>;
  getTotalWeight(filters?: { dateFrom?: number; dateTo?: number }): Promise<number>;
}