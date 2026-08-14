import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { Alert } from 'react-native';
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
import { bluetoothClassicService } from '../data/bluetooth/BluetoothClassicService';
import { parseAsciiData } from '../utils/asciiParser';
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
  clearError: () => void;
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

  isDark: boolean;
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
  const systemColorScheme = useColorScheme();
  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' && systemColorScheme === 'dark');

  // Stable refs to avoid stale closures in callbacks
  const availableDevicesRef = useRef<ScaleDevice[]>([]);
  useEffect(() => { availableDevicesRef.current = scaleState.availableDevices; }, [scaleState.availableDevices]);

  const stabilityDeltaRef = useRef(settings.stabilityDelta);
  const stabilityTimeRef = useRef(settings.stabilityTime);
  // Реактивные refs - обновляются при изменении настроек
  useEffect(() => { stabilityDeltaRef.current = settings.stabilityDelta; }, [settings.stabilityDelta]);
  useEffect(() => { stabilityTimeRef.current = settings.stabilityTime; }, [settings.stabilityTime]);

  // Refs РґР»СЏ СЃС‚Р°Р±РёР»СЊРЅРѕРіРѕ РґРѕСЃС‚СѓРїР° РІ saveWeighing (РёР·Р±РµРіР°РµРј stale closure)
  const scaleStateRef = useRef(scaleState);
  useEffect(() => { scaleStateRef.current = scaleState; }, [scaleState]);
  const weighingStateRef = useRef(weighingState);
  useEffect(() => { weighingStateRef.current = weighingState; }, [weighingState]);
  const settingsRef = useRef(settings);
  useEffect(() => { settingsRef.current = settings; }, [settings]);

  // Weight buffer for stability detection
  const weightBufferRef = useRef<number[]>([]);
  const stableStartTimeRef = useRef<number | null>(null);

  // ====== Error Display Helper ======
  const showErrorAlert = useCallback((title: string, message: string) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'OK', onPress: () => dispatchScale({ type: 'SET_LAST_ERROR', error: null }) },
      ],
      { cancelable: false }
    );
  }, []);

  // ====== Load settings ======
  useEffect(() => {
    (async () => {
      try {
        const s = await settingsRepo.getAll();
        dispatchSettings({ type: 'SET_SETTINGS', settings: s });
        await logger.info('system', 'РџСЂРёР»РѕР¶РµРЅРёРµ Р·Р°РїСѓС‰РµРЅРѕ');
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

  // ====== Bluetooth Classic Callbacks Setup (один раз при монтировании) ======
  useEffect(() => {
    bluetoothClassicService.setCallbacks({
      onDeviceFound: (device: any) => {
        try {
          const scaleDevice: ScaleDevice = {
            id: device.id,
            name: device.name || 'Неизвестное устройство',
            type: 'classic',
            isConnected: false,
            isFavorite: false,
            rssi: device.rssi || undefined,
          };

          // Дедупликация: проверяем, нет ли уже такого устройства
          const currentDevices = availableDevicesRef.current;
          const exists = currentDevices.some((d) => d.id === device.id);
          if (exists) return;

          const updated = [...currentDevices, scaleDevice];
          dispatchScale({ type: 'SET_AVAILABLE_DEVICES', devices: updated });
        } catch (err) {
          console.error('[AppContext] onDeviceFound error:', err);
          showErrorAlert('Ошибка при обработке устройства', String(err));
        }
      },
      onConnected: (device: any) => {
        try {
          const scaleDevice: ScaleDevice = {
            id: device.id,
            name: device.name || 'Неизвестное устройство',
            type: 'classic',
            isConnected: true,
            isFavorite: false,
            lastConnected: Date.now(),
            rssi: device.rssi || undefined,
          };
          deviceRepo.save(scaleDevice).catch(() => {});
          dispatchScale({ type: 'SET_CONNECTED_DEVICE', device: scaleDevice });
          dispatchScale({ type: 'SET_CONNECTION_STATUS', status: 'connected' });
          logger.info('connection', `Подключено: ${device.name || device.id}`);
        } catch (err) {
          console.error('[AppContext] onConnected error:', err);
          showErrorAlert('Ошибка при подключении', String(err));
        }
      },
      onDisconnected: (deviceId: string) => {
        dispatchScale({ type: 'SET_CONNECTED_DEVICE', device: null });
        dispatchScale({ type: 'SET_CONNECTION_STATUS', status: 'disconnected' });
        dispatchScale({ type: 'SET_CURRENT_WEIGHT', weight: 0 });
        dispatchScale({ type: 'SET_IS_STABLE', stable: false });
        weightBufferRef.current = [];
        stableStartTimeRef.current = null;
        logger.info('connection', `Отключено: ${deviceId}`);
      },
      onDataReceived: (rawData: string, _weight: number | null) => {
        try {
          dispatchScale({ type: 'SET_LAST_RAW_DATA', data: rawData });

          // Парсим вес из ASCII данных (CSR BC417)
          const parsed = parseAsciiData(rawData);
          if (parsed.success && parsed.weight !== null && parsed.weight > 0) {
            dispatchScale({ type: 'SET_CURRENT_WEIGHT', weight: parsed.weight });

            // Stability detection — считаем секунды стабильности
            const buffer = weightBufferRef.current;
            buffer.push(parsed.weight);
            if (buffer.length > 10) buffer.shift();

            if (buffer.length >= 3) {
              const min = Math.min(...buffer);
              const max = Math.max(...buffer);
              const delta = max - min;

              if (delta <= stabilityDeltaRef.current) {
                if (stableStartTimeRef.current === null) {
                  stableStartTimeRef.current = Date.now();
                }
                const elapsed = (Date.now() - stableStartTimeRef.current) / 1000;
                if (elapsed >= stabilityTimeRef.current) {
                  dispatchScale({ type: 'SET_IS_STABLE', stable: true });
                }
              } else {
                stableStartTimeRef.current = null;
                dispatchScale({ type: 'SET_IS_STABLE', stable: false });
              }
            }
          }
        } catch (err) {
          console.error('[AppContext] onDataReceived error:', err);
          showErrorAlert('Ошибка при обработке данных с весов', String(err));
        }
      },
      onError: (error: string) => {
        try {
          dispatchScale({ type: 'SET_LAST_ERROR', error });
          logger.error('connection', error);
          // Показываем ошибку пользователю
          showErrorAlert('Ошибка Bluetooth', error);
        } catch (err) {
          console.error('[AppContext] onError error:', err);
        }
      },
    });

    // Очистка при размонтировании
    return () => {
      bluetoothClassicService.destroy();
    };
  }, []);

  // ====== Scan ======
  const scanDevices = useCallback(async (nameFilter?: string) => {
    dispatchScale({ type: 'SET_IS_SCANNING', scanning: true });
    // Clear previous results
    dispatchScale({ type: 'SET_AVAILABLE_DEVICES', devices: [] });
    await logger.info('connection', 'Поиск Bluetooth-устройств...');

    try {
      const success = await bluetoothClassicService.startScan();
      if (!success) {
        // Fallback: show saved devices
        const saved = await deviceRepo.getAll();
        dispatchScale({ type: 'SET_AVAILABLE_DEVICES', devices: saved });
        showErrorAlert(
          'Ошибка сканирования',
          'Не удалось запустить сканирование. Проверьте разрешения Bluetooth и геолокации.'
        );
      }
    } catch (err: any) {
      dispatchScale({ type: 'SET_LAST_ERROR', error: err.message || 'Неизвестная ошибка сканирования' });
      showErrorAlert('Ошибка сканирования', err.message || 'Не удалось найти устройства');
    } finally {
      dispatchScale({ type: 'SET_IS_SCANNING', scanning: false });
    }
  }, [showErrorAlert]);

  // ====== Connect ======
  const connectDevice = useCallback(async (device: ScaleDevice) => {
    dispatchScale({ type: 'SET_CONNECTION_STATUS', status: 'connecting' });
    dispatchScale({ type: 'SET_LAST_ERROR', error: null });
    await logger.info('connection', `Подключение к ${device.name}...`, undefined, device.id);

    try {
      // Ищем реальное устройство из результатов сканирования (с advertising, rssi)
      const foundDevice = availableDevicesRef.current.find((d) => d.id === device.id);
      
      // Если нашли - передаём реальное устройство, иначе используем переданное
      const deviceToConnect = foundDevice || device;

      const success = await bluetoothClassicService.connect(deviceToConnect as any);
      if (!success) {
        dispatchScale({ type: 'SET_CONNECTION_STATUS', status: 'error' });
        const errorMsg = 'Не удалось подключиться к устройству';
        dispatchScale({ type: 'SET_LAST_ERROR', error: errorMsg });
        showErrorAlert('Ошибка подключения', errorMsg);
      }
    } catch (err: any) {
      dispatchScale({ type: 'SET_CONNECTION_STATUS', status: 'error' });
      dispatchScale({ type: 'SET_LAST_ERROR', error: err.message || 'Неизвестная ошибка подключения' });
      showErrorAlert(
        'Ошибка подключения',
        err.message || 'Не удалось подключиться к устройству'
      );
    }
  }, [showErrorAlert]);

  // ====== Disconnect ======
  const disconnectDevice = useCallback(async () => {
    const device = scaleState.connectedDevice;
    if (device) {
      await logger.info('connection', `Отключение от ${device.name}`, undefined, device.id);
      await deviceRepo.updateConnectionStatus(device.id, false).catch(() => {});
    }
    try {
      await bluetoothClassicService.disconnect();
      weightBufferRef.current = [];
      stableStartTimeRef.current = null;
    } catch (err: any) {
      logger.warn('connection', `Ошибка при отключении: ${err.message}`);
      // При отключении ошибку не показываем, так как это может быть нормальное поведение
      weightBufferRef.current = [];
      stableStartTimeRef.current = null;
    }
  }, [scaleState.connectedDevice]);

  // ====== Devices ======
  const saveDevice = useCallback(async (device: ScaleDevice) => {
    await deviceRepo.save(device);
    await logger.info('connection', `РЈСЃС‚СЂРѕР№СЃС‚РІРѕ СЃРѕС…СЂР°РЅРµРЅРѕ: ${device.name}`, undefined, device.id);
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
    // Снимок состояния НАЧАЛО ФУНКЦИИ — защита от race condition
    const snapshot = {
      weight: scaleStateRef.current.currentWeight,
      rawData: scaleStateRef.current.lastRawData,
      connectedDevice: scaleStateRef.current.connectedDevice,
      mode: weighingStateRef.current.mode,
      cargoName: weighingStateRef.current.currentCargoName,
      sender: weighingStateRef.current.currentSender,
      receiver: weighingStateRef.current.currentReceiver,
      notes: weighingStateRef.current.currentNotes,
      unit: settingsRef.current.unit,
    };

    if (snapshot.weight <= 0) {
      await logger.warn('save', 'Попытка сохранить нулевой вес');
      return null;
    }

    dispatchWeighing({ type: 'SET_IS_SAVING', saving: true });

    try {
      // Пробуем ASCII парсер (CSR BC417) первым
      const asciiResult = parseAsciiData(snapshot.rawData);
      let protocol: 1 | 2 | 3 = 1;

      if (asciiResult.success) {
        // ASCII формат — определяем протокол по содержимому
        protocol = 1;
      } else {
        // Fallback на старые протоколы для BLE
        const protocolResult = protocolParser.parse(snapshot.rawData);
        protocol = (protocolResult.protocol as 1 | 2 | 3) || 1;
      }

      const weighing: Weighing = {
        id: generateId(),
        weight: snapshot.weight,
        unit: snapshot.unit,
        timestamp: Date.now(),
        mode: snapshot.mode,
        cargoName: cargoData?.cargoName ?? snapshot.cargoName,
        sender: cargoData?.sender ?? snapshot.sender,
        receiver: cargoData?.receiver ?? snapshot.receiver,
        notes: cargoData?.notes ?? snapshot.notes,
        protocol,
        status: 'saved',
        deviceId: snapshot.connectedDevice?.id ?? 'unknown',
        deviceName: snapshot.connectedDevice?.name ?? 'Неизвестно',
        rawData: snapshot.rawData,
        createdAt: Date.now(),
      };

      await weighingRepo.insert(weighing);
      await logger.info('save', `РЎРѕС…СЂР°РЅРµРЅРѕ: ${weighing.weight} РєРі`, undefined, weighing.deviceId);

      dispatchWeighing({ type: 'SET_LAST_SAVED', weighing });

      if (settingsRef.current.autoClearFields) {
        dispatchWeighing({ type: 'CLEAR_FIELDS' });
      }

      return weighing;
    } catch (err) {
      await logger.error('save', 'РћС€РёР±РєР° СЃРѕС…СЂР°РЅРµРЅРёСЏ', String(err));
      return null;
    } finally {
      dispatchWeighing({ type: 'SET_IS_SAVING', saving: false });
    }
  }, []);

  const clearFields = useCallback(() => {
    dispatchWeighing({ type: 'CLEAR_FIELDS' });
  }, []);

  // ====== Journal ======
  const getAllWeighings = useCallback(async () => await weighingRepo.getAll(), []);
  const getFilteredWeighings = useCallback(async (filters: any) => await weighingRepo.getFiltered(filters), []);
  const getWeighingById = useCallback(async (id: string) => await weighingRepo.getById(id), []);
  const updateWeighing = useCallback(async (w: Weighing) => {
    await weighingRepo.update(w);
    await logger.info('save', `Р—Р°РїРёСЃСЊ РѕР±РЅРѕРІР»РµРЅР°: ${w.id}`);
  }, []);
  const deleteWeighing = useCallback(async (id: string) => {
    await weighingRepo.delete(id);
    await logger.info('save', `Р—Р°РїРёСЃСЊ СѓРґР°Р»РµРЅР°: ${id}`);
  }, []);
  const deleteAllWeighings = useCallback(async () => {
    await weighingRepo.deleteAll();
    await logger.warn('save', 'Р–СѓСЂРЅР°Р» РѕС‡РёС‰РµРЅ');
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
  const clearError = useCallback(() => {
    dispatchScale({ type: 'SET_LAST_ERROR', error: null });
  }, []);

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
    clearError,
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

