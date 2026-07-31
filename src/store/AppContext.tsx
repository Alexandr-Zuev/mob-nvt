import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import { AppSettings, DEFAULT_SETTINGS } from '../domain/entities/AppSettings';
import { ScaleDevice } from '../domain/entities/ScaleDevice';
import { Weighing, WeighingMode } from '../domain/entities/Weighing';
import { LogEntry } from '../domain/entities/LogEntry';
import {
  SettingsRepository,
  WeighingRepository,
  LogRepository,
  DeviceRepository,
  logger,
} from '../data/database/Database';
import { ProtocolParser } from '../data/parsing/ProtocolParser';
import { bleService } from '../data/ble/BleService';
import { settingsReducer, initialSettingsState } from './settingsStore';
import { scaleReducer, initialScaleState, ConnectionStatus } from './scaleStore';
import { weighingReducer, initialWeighingState } from './weighingStore';
import { logReducer, initialLogState } from './logStore';
import { generateId } from '../utils/formatters';

interface AppContextType {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;

  connectionStatus: ConnectionStatus;
  connectedDevice: ScaleDevice | null;
  availableDevices: ScaleDevice[];
  isScanning: boolean;
  currentWeight: number;
  isStable: boolean;
  lastRawData: string;
  lastError: string | null;
  scanDevices: (nameFilter?: string) => Promise<void>;
  connectDevice: (device: ScaleDevice) => Promise<void>;
  disconnectDevice: () => Promise<void>;
  saveDevice: (device: ScaleDevice) => Promise<void>;
  getSavedDevices: () => Promise<ScaleDevice[]>;

  mode: WeighingMode;
  cargoName: string;
  sender: string;
  receiver: string;
  notes: string;
  isSaving: boolean;
  lastSaved: Weighing | null;
  setMode: (mode: WeighingMode) => void;
  setCargoName: (name: string) => void;
  setSender: (s: string) => void;
  setReceiver: (r: string) => void;
  setNotes: (n: string) => void;
  saveWeighing: (cargoData?: { cargoName?: string; sender?: string; receiver?: string; notes?: string }) => Promise<Weighing | null>;
  clearFields: () => void;

  getAllWeighings: () => Promise<Weighing[]>;
  getFilteredWeighings: (filters: any) => Promise<Weighing[]>;
  getWeighingById: (id: string) => Promise<Weighing | null>;
  updateWeighing: (w: Weighing) => Promise<void>;
  deleteWeighing: (id: string) => Promise<void>;
  deleteAllWeighings: () => Promise<void>;
  getWeighingCount: () => Promise<number>;
  getTotalWeight: (filters?: { dateFrom?: number; dateTo?: number }) => Promise<number>;

  logs: LogEntry[];
  logFilterLevel: string | null;
  logFilterType: string | null;
  loadLogs: () => Promise<void>;
  setLogFilterLevel: (level: string | null) => void;
  setLogFilterType: (type: string | null) => void;
  clearLogs: () => Promise<void>;
  exportLogs: () => Promise<string>;

  isDark: false;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const settingsRepo = new SettingsRepository();
const weighingRepo = new WeighingRepository();
const logRepo = new LogRepository();
const deviceRepo = new DeviceRepository();
const protocolParser = new ProtocolParser();

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [settingsState, dispatchSettings] = useReducer(settingsReducer, initialSettingsState);
  const [scaleState, dispatchScale] = useReducer(scaleReducer, initialScaleState);
  const [weighingState, dispatchWeighing] = useReducer(weighingReducer, initialWeighingState);
  const [logState, dispatchLog] = useReducer(logReducer, initialLogState);

  const settings = settingsState.settings;
  const isDark = false;

  // Stable refs to avoid stale closures in callbacks
  const connectionStatusRef = useRef<ConnectionStatus>('disconnected');
  useEffect(() => { connectionStatusRef.current = scaleState.connectionStatus; }, [scaleState.connectionStatus]);

  const stabilityDeltaRef = useRef(settings.stabilityDelta);
  const stabilityTimeRef = useRef(settings.stabilityTime);
  useEffect(() => { stabilityDeltaRef.current = settings.stabilityDelta; }, [settings.stabilityDelta]);
  useEffect(() => { stabilityTimeRef.current = settings.stabilityTime; }, [settings.stabilityTime]);

  // Weight buffer for stability detection
  const weightBufferRef = useRef<number[]>([]);
  const stableCounterRef = useRef(0);

  // ====== Load settings ======
  useEffect(() => {
    (async () => {
      try {
        const s = await settingsRepo.getAll();
        dispatchSettings({ type: 'SET_SETTINGS', settings: s });
        await logger.info('system', 'Приложение запущено');
        await loadLogs();
      } catch (err) {
        console.error('Failed to load settings:', err);
        dispatchSettings({ type: 'SET_SETTINGS', settings: DEFAULT_SETTINGS });
      }
    })();
  }, []);

  // ====== Settings ======
  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    dispatchSettings({ type: 'UPDATE_SETTINGS', settings: partial });
    await settingsRepo.setMultiple(partial);
  }, []);

  const resetSettings = useCallback(async () => {
    await settingsRepo.reset();
    dispatchSettings({ type: 'RESET' });
    const fresh = await settingsRepo.getAll();
    dispatchSettings({ type: 'SET_SETTINGS', settings: fresh });
  }, []);

  // ====== BLE Callbacks Setup ======
  useEffect(() => {
    bleService.setCallbacks({
      onDeviceFound: (device) => {
        const scaleDevice: ScaleDevice = {
          id: device.id,
          name: device.name || 'Неизвестное устройство',
          type: 'ble',
          isConnected: false,
          isFavorite: false,
          rssi: device.rssi || undefined,
        };
        dispatchScale({ type: 'SET_AVAILABLE_DEVICES', devices: [...scaleState.availableDevices, scaleDevice] });
      },
      onConnected: (device) => {
        const scaleDevice: ScaleDevice = {
          ...scaleState.connectedDevice!,
          isConnected: true,
          lastConnected: Date.now(),
        };
        deviceRepo.save(scaleDevice).catch(() => {});
        dispatchScale({ type: 'SET_CONNECTED_DEVICE', device: scaleDevice });
        dispatchScale({ type: 'SET_CONNECTION_STATUS', status: 'connected' });
        logger.info('connection', `Подключено: ${device.name || device.id}`);
      },
      onDisconnected: (deviceId) => {
        dispatchScale({ type: 'SET_CONNECTED_DEVICE', device: null });
        dispatchScale({ type: 'SET_CONNECTION_STATUS', status: 'disconnected' });
        dispatchScale({ type: 'SET_CURRENT_WEIGHT', weight: 0 });
        dispatchScale({ type: 'SET_IS_STABLE', stable: false });
        weightBufferRef.current = [];
        stableCounterRef.current = 0;
        logger.info('connection', `Отключено: ${deviceId}`);
      },
      onDataReceived: (rawData, _weight) => {
        dispatchScale({ type: 'SET_LAST_RAW_DATA', data: rawData });

        // Пытаемся распарсить вес из сырых данных
        const parsed = protocolParser.parse(rawData);
        if (parsed.success && parsed.weight !== undefined && parsed.weight > 0) {
          dispatchScale({ type: 'SET_CURRENT_WEIGHT', weight: parsed.weight });

          // Stability detection
          const buffer = weightBufferRef.current;
          buffer.push(parsed.weight);
          if (buffer.length > 5) buffer.shift();

          if (buffer.length >= 3) {
            const min = Math.min(...buffer);
            const max = Math.max(...buffer);
            const delta = max - min;

            if (delta <= stabilityDeltaRef.current) {
              stableCounterRef.current++;
              if (stableCounterRef.current >= stabilityTimeRef.current) {
                dispatchScale({ type: 'SET_IS_STABLE', stable: true });
              }
            } else {
              stableCounterRef.current = 0;
              dispatchScale({ type: 'SET_IS_STABLE', stable: false });
            }
          }
        }
      },
      onError: (error) => {
        dispatchScale({ type: 'SET_LAST_ERROR', error });
        logger.error('connection', error);
      },
    });
  }, [scaleState.availableDevices, scaleState.connectedDevice]);

  // ====== Scan ======
  const scanDevices = useCallback(async (nameFilter?: string) => {
    dispatchScale({ type: 'SET_IS_SCANNING', scanning: true });
    // Clear previous results
    dispatchScale({ type: 'SET_AVAILABLE_DEVICES', devices: [] });
    await logger.info('connection', 'Поиск Bluetooth-устройств...');

    const success = await bleService.startScan(nameFilter);
    if (!success) {
      // Fallback: show saved devices
      const saved = await deviceRepo.getAll();
      dispatchScale({ type: 'SET_AVAILABLE_DEVICES', devices: saved });
    }

    dispatchScale({ type: 'SET_IS_SCANNING', scanning: false });
  }, []);

  // ====== Connect ======
  const connectDevice = useCallback(async (device: ScaleDevice) => {
    dispatchScale({ type: 'SET_CONNECTION_STATUS', status: 'connecting' });
    dispatchScale({ type: 'SET_LAST_ERROR', error: null });
    await logger.info('connection', `Подключение к ${device.name}...`, undefined, device.id);

    // Convert ScaleDevice to BLE Device
    const bleDevice = {
      id: device.id,
      name: device.name,
      rssi: undefined,
      advertising: undefined,
      servicesCache: undefined,
      mtu: undefined,
      state: 'disconnected' as any,
    };

    const success = await bleService.connect(bleDevice as any);
    if (!success) {
      dispatchScale({ type: 'SET_CONNECTION_STATUS', status: 'error' });
      dispatchScale({ type: 'SET_LAST_ERROR', error: 'Не удалось подключиться' });
    }
  }, []);

  // ====== Disconnect ======
  const disconnectDevice = useCallback(async () => {
    const device = scaleState.connectedDevice;
    if (device) {
      await logger.info('connection', `Отключение от ${device.name}`, undefined, device.id);
      await deviceRepo.updateConnectionStatus(device.id, false).catch(() => {});
    }
    await bleService.disconnect();
    weightBufferRef.current = [];
    stableCounterRef.current = 0;
  }, [scaleState.connectedDevice]);

  // ====== Devices ======
  const saveDevice = useCallback(async (device: ScaleDevice) => {
    await deviceRepo.save(device);
    await logger.info('connection', `Устройство сохранено: ${device.name}`, undefined, device.id);
  }, []);

  const getSavedDevices = useCallback(async () => {
    return await deviceRepo.getAll();
  }, []);

  // ====== Weighing ======
  const setMode = useCallback((mode: WeighingMode) => {
    dispatchWeighing({ type: 'SET_MODE', mode });
  }, []);
  const setCargoName = useCallback((name: string) => {
    dispatchWeighing({ type: 'SET_CARGO_NAME', name });
  }, []);
  const setSender = useCallback((s: string) => {
    dispatchWeighing({ type: 'SET_SENDER', sender: s });
  }, []);
  const setReceiver = useCallback((r: string) => {
    dispatchWeighing({ type: 'SET_RECEIVER', receiver: r });
  }, []);
  const setNotes = useCallback((n: string) => {
    dispatchWeighing({ type: 'SET_NOTES', notes: n });
  }, []);

  const saveWeighing = useCallback(async (cargoData?: { cargoName?: string; sender?: string; receiver?: string; notes?: string }): Promise<Weighing | null> => {
    if (scaleState.currentWeight <= 0) {
      await logger.warn('save', 'Попытка сохранить нулевой вес');
      return null;
    }

    dispatchWeighing({ type: 'SET_IS_SAVING', saving: true });

    try {
      const protocolResult = protocolParser.parse(scaleState.lastRawData);
      const protocol: 1 | 2 | 3 = (protocolResult.protocol as 1 | 2 | 3) || 1;

      const weighing: Weighing = {
        id: generateId(),
        weight: scaleState.currentWeight,
        unit: settings.unit,
        timestamp: Date.now(),
        mode: weighingState.mode,
        cargoName: cargoData?.cargoName ?? weighingState.currentCargoName,
        sender: cargoData?.sender ?? weighingState.currentSender,
        receiver: cargoData?.receiver ?? weighingState.currentReceiver,
        notes: cargoData?.notes ?? weighingState.currentNotes,
        protocol,
        status: 'saved',
        deviceId: scaleState.connectedDevice?.id ?? 'unknown',
        deviceName: scaleState.connectedDevice?.name ?? 'Неизвестно',
        rawData: scaleState.lastRawData,
        createdAt: Date.now(),
      };

      await weighingRepo.insert(weighing);
      await logger.info('save', `Сохранено: ${weighing.weight} кг`, undefined, weighing.deviceId);

      dispatchWeighing({ type: 'SET_LAST_SAVED', weighing });

      if (settings.autoClearFields) {
        dispatchWeighing({ type: 'CLEAR_FIELDS' });
      }

      return weighing;
    } catch (err) {
      await logger.error('save', 'Ошибка сохранения', String(err));
      return null;
    } finally {
      dispatchWeighing({ type: 'SET_IS_SAVING', saving: false });
    }
  }, [scaleState, weighingState, settings]);

  const clearFields = useCallback(() => {
    dispatchWeighing({ type: 'CLEAR_FIELDS' });
  }, []);

  // ====== Journal ======
  const getAllWeighings = useCallback(async () => await weighingRepo.getAll(), []);
  const getFilteredWeighings = useCallback(async (filters: any) => await weighingRepo.getFiltered(filters), []);
  const getWeighingById = useCallback(async (id: string) => await weighingRepo.getById(id), []);
  const updateWeighing = useCallback(async (w: Weighing) => {
    await weighingRepo.update(w);
    await logger.info('save', `Запись обновлена: ${w.id}`);
  }, []);
  const deleteWeighing = useCallback(async (id: string) => {
    await weighingRepo.delete(id);
    await logger.info('save', `Запись удалена: ${id}`);
  }, []);
  const deleteAllWeighings = useCallback(async () => {
    await weighingRepo.deleteAll();
    await logger.warn('save', 'Журнал очищен');
  }, []);
  const getWeighingCount = useCallback(async () => await weighingRepo.getCount(), []);
  const getTotalWeight = useCallback(async (filters?: { dateFrom?: number; dateTo?: number }) => await weighingRepo.getTotalWeight(filters), []);

  // ====== Logs ======
  const loadLogs = useCallback(async () => {
    const logs = await logRepo.getAll();
    dispatchLog({ type: 'SET_LOGS', logs });
  }, []);
  const setLogFilterLevel = useCallback((level: string | null) => {
    dispatchLog({ type: 'SET_FILTER_LEVEL', level });
  }, []);
  const setLogFilterType = useCallback((filterType: string | null) => {
    dispatchLog({ type: 'SET_FILTER_TYPE' as const, filterType });
  }, []);
  const clearLogs = useCallback(async () => {
    await logRepo.deleteAll();
    dispatchLog({ type: 'CLEAR' });
  }, []);
  const exportLogs = useCallback(async () => {
    const logs = await logRepo.getAll();
    return logs.map((l) =>
      `[${new Date(l.timestamp).toISOString()}] [${l.level.toUpperCase()}] [${l.type}] ${l.message}${l.details ? ` | ${l.details}` : ''}`
    ).join('\n');
  }, []);

  // ====== Value ======
  const value: AppContextType = {
    settings, updateSettings, resetSettings,

    connectionStatus: scaleState.connectionStatus,
    connectedDevice: scaleState.connectedDevice,
    availableDevices: scaleState.availableDevices,
    isScanning: scaleState.isScanning,
    currentWeight: scaleState.currentWeight,
    isStable: scaleState.isStable,
    lastRawData: scaleState.lastRawData,
    lastError: scaleState.lastError,
    scanDevices,
    connectDevice,
    disconnectDevice,
    saveDevice,
    getSavedDevices,

    mode: weighingState.mode,
    cargoName: weighingState.currentCargoName,
    sender: weighingState.currentSender,
    receiver: weighingState.currentReceiver,
    notes: weighingState.currentNotes,
    isSaving: weighingState.isSaving,
    lastSaved: weighingState.lastSaved,
    setMode, setCargoName, setSender, setReceiver, setNotes,
    saveWeighing, clearFields,

    getAllWeighings, getFilteredWeighings, getWeighingById,
    updateWeighing, deleteWeighing, deleteAllWeighings,
    getWeighingCount, getTotalWeight,

    logs: logState.logs,
    logFilterLevel: logState.filterLevel,
    logFilterType: logState.filterType,
    loadLogs, setLogFilterLevel, setLogFilterType,
    clearLogs, exportLogs,

    isDark,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextType {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
