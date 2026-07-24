import React, { createContext, useContext, useState, ReactNode } from 'react';
import { AppSettings } from '../types';

interface SettingsContextType {
  settings: AppSettings;
  updateSettings: (newSettings: Partial<AppSettings>) => void;
  resetSettings: () => void;
}

const defaultSettings: AppSettings = {
  theme: 'light',
  notifications: true,
  unit: 'kg',
  dataSource: 'mock',
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>({
    theme: 'light',
    notifications: true,
    unit: 'kg',
    dataSource: 'mock', // По умолчанию используем mock данные
    bluetoothDeviceId: undefined,
    wifiConfig: {
      host: 'broker.hivemq.com',
      port: 1883,
      topic: 'cargo/weight/data',
    },
  });

  const updateSettings = (newSettings: Partial<AppSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  };

  const resetSettings = () => {
    setSettings({ ...defaultSettings, theme: 'light' });
  };

  return (
    <SettingsContext.Provider value={{ settings: { ...defaultSettings, ...settings }, updateSettings, resetSettings }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within SettingsProvider');
  }
  return context;
};

