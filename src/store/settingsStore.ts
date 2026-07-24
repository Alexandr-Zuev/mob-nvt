import { AppSettings, DEFAULT_SETTINGS } from '../domain/entities/AppSettings';

export interface SettingsState {
  settings: AppSettings;
  isLoaded: boolean;
}

type SettingsAction =
  | { type: 'SET_SETTINGS'; settings: AppSettings }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<AppSettings> }
  | { type: 'RESET' };

export const initialSettingsState: SettingsState = {
  settings: DEFAULT_SETTINGS,
  isLoaded: false,
};

export function settingsReducer(state: SettingsState, action: SettingsAction): SettingsState {
  switch (action.type) {
    case 'SET_SETTINGS':
      return { ...state, settings: action.settings, isLoaded: true };
    case 'UPDATE_SETTINGS':
      return { ...state, settings: { ...state.settings, ...action.settings } };
    case 'RESET':
      return { ...state, settings: DEFAULT_SETTINGS };
    default:
      return state;
  }
}

export type { SettingsAction };