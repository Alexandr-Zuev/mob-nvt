import { LogEntry } from '../domain/entities/LogEntry';

export interface LogState {
  logs: LogEntry[];
  filterLevel: string | null;
  filterType: string | null;
}

type LogAction =
  | { type: 'SET_LOGS'; logs: LogEntry[] }
  | { type: 'ADD_LOG'; log: LogEntry }
  | { type: 'SET_FILTER_LEVEL'; level: string | null }
  | { type: 'SET_FILTER_TYPE'; filterType: string | null }
  | { type: 'CLEAR' };

export const initialLogState: LogState = {
  logs: [],
  filterLevel: null,
  filterType: null,
};

export function logReducer(state: LogState, action: LogAction): LogState {
  switch (action.type) {
    case 'SET_LOGS':
      return { ...state, logs: action.logs };
    case 'ADD_LOG':
      return { ...state, logs: [action.log, ...state.logs] };
    case 'SET_FILTER_LEVEL':
      return { ...state, filterLevel: action.level };
    case 'SET_FILTER_TYPE':
      return { ...state, filterType: action.filterType };
    case 'CLEAR':
      return { ...state, logs: [] };
    default:
      return state;
  }
}

export type { LogAction };