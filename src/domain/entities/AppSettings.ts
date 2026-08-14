export interface AppSettings {
  unit: 'kg' | 't';
  theme: 'light' | 'dark' | 'system';
  language: 'ru' | 'en';
  fontSize: 'small' | 'medium' | 'large';

  connectionTimeout: number;
  bluetoothFilter: string;
  autoReconnect: boolean;

  stabilityDelta: number;
  stabilityTime: number;
  autoSaveInterval: number;
  autoSaveStable: boolean;
  autoClearFields: boolean;

  pdfTemplate: string;
  exportSignature: string;
  exportAutoOpen: boolean;

  notificationsEnabled: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  unit: 'kg',
  theme: 'light',
  language: 'ru',
  fontSize: 'medium',

  connectionTimeout: 10,
  bluetoothFilter: '',
  autoReconnect: true,

  stabilityDelta: 0.1,
  stabilityTime: 2,
  autoSaveInterval: 5,
  autoSaveStable: false,
  autoClearFields: true,

  pdfTemplate: '',
  exportSignature: '',
  exportAutoOpen: true,

  notificationsEnabled: true,
  soundEnabled: true,
  vibrationEnabled: true,
};