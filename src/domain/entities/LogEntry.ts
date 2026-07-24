export type LogLevel = 'info' | 'warn' | 'error';
export type LogType = 'connection' | 'parsing' | 'save' | 'export' | 'system';

export interface LogEntry {
  id: number;
  level: LogLevel;
  type: LogType;
  message: string;
  details?: string;
  deviceId?: string;
  timestamp: number;
}