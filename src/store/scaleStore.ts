import { ScaleDevice } from '../domain/entities/ScaleDevice';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface ScaleState {
  connectedDevice: ScaleDevice | null;
  connectionStatus: ConnectionStatus;
  availableDevices: ScaleDevice[];
  isScanning: boolean;
  lastRawData: string;
  currentWeight: number;
  isStable: boolean;
  stabilityTimer: number;
  lastError: string | null;
}

type ScaleAction =
  | { type: 'SET_CONNECTED_DEVICE'; device: ScaleDevice | null }
  | { type: 'SET_CONNECTION_STATUS'; status: ConnectionStatus }
  | { type: 'SET_AVAILABLE_DEVICES'; devices: ScaleDevice[] }
  | { type: 'SET_IS_SCANNING'; scanning: boolean }
  | { type: 'SET_LAST_RAW_DATA'; data: string }
  | { type: 'SET_CURRENT_WEIGHT'; weight: number }
  | { type: 'SET_IS_STABLE'; stable: boolean }
  | { type: 'SET_STABILITY_TIMER'; timer: number }
  | { type: 'SET_LAST_ERROR'; error: string | null }
  | { type: 'RESET' };

export const initialScaleState: ScaleState = {
  connectedDevice: null,
  connectionStatus: 'disconnected',
  availableDevices: [],
  isScanning: false,
  lastRawData: '',
  currentWeight: 0,
  isStable: false,
  stabilityTimer: 0,
  lastError: null,
};

export function scaleReducer(state: ScaleState, action: ScaleAction): ScaleState {
  switch (action.type) {
    case 'SET_CONNECTED_DEVICE':
      return { ...state, connectedDevice: action.device };
    case 'SET_CONNECTION_STATUS':
      return { ...state, connectionStatus: action.status };
    case 'SET_AVAILABLE_DEVICES':
      return { ...state, availableDevices: action.devices };
    case 'SET_IS_SCANNING':
      return { ...state, isScanning: action.scanning };
    case 'SET_LAST_RAW_DATA':
      return { ...state, lastRawData: action.data };
    case 'SET_CURRENT_WEIGHT':
      return { ...state, currentWeight: action.weight };
    case 'SET_IS_STABLE':
      return { ...state, isStable: action.stable };
    case 'SET_STABILITY_TIMER':
      return { ...state, stabilityTimer: action.timer };
    case 'SET_LAST_ERROR':
      return { ...state, lastError: action.error };
    case 'RESET':
      return initialScaleState;
    default:
      return state;
  }
}

export type { ScaleAction };