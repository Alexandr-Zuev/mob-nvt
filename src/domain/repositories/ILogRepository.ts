import { LogEntry } from '../../domain/entities/LogEntry';

export interface ILogRepository {
  getAll(filters?: {
    level?: string;
    type?: string;
    dateFrom?: number;
    dateTo?: number;
  }): Promise<LogEntry[]>;
  insert(entry: Omit<LogEntry, 'id'>): Promise<number>;
  deleteAll(): Promise<void>;
  getRecent(limit: number): Promise<LogEntry[]>;
}