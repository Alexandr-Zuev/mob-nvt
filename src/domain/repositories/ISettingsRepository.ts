import { AppSettings } from '../../domain/entities/AppSettings';

export interface ISettingsRepository {
  getAll(): Promise<AppSettings>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  setMultiple(settings: Partial<AppSettings>): Promise<void>;
  reset(): Promise<void>;
}