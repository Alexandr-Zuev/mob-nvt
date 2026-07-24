import { Weighing, WeighingMode } from '../domain/entities/Weighing';

export interface WeighingState {
  currentCargoName: string;
  currentSender: string;
  currentReceiver: string;
  currentNotes: string;
  mode: WeighingMode;
  isSaving: boolean;
  lastSaved: Weighing | null;
}

type WeighingAction =
  | { type: 'SET_CARGO_NAME'; name: string }
  | { type: 'SET_SENDER'; sender: string }
  | { type: 'SET_RECEIVER'; receiver: string }
  | { type: 'SET_NOTES'; notes: string }
  | { type: 'SET_MODE'; mode: WeighingMode }
  | { type: 'SET_IS_SAVING'; saving: boolean }
  | { type: 'SET_LAST_SAVED'; weighing: Weighing | null }
  | { type: 'CLEAR_FIELDS' }
  | { type: 'RESET' };

export const initialWeighingState: WeighingState = {
  currentCargoName: '',
  currentSender: '',
  currentReceiver: '',
  currentNotes: '',
  mode: 'manual',
  isSaving: false,
  lastSaved: null,
};

export function weighingReducer(state: WeighingState, action: WeighingAction): WeighingState {
  switch (action.type) {
    case 'SET_CARGO_NAME':
      return { ...state, currentCargoName: action.name };
    case 'SET_SENDER':
      return { ...state, currentSender: action.sender };
    case 'SET_RECEIVER':
      return { ...state, currentReceiver: action.receiver };
    case 'SET_NOTES':
      return { ...state, currentNotes: action.notes };
    case 'SET_MODE':
      return { ...state, mode: action.mode };
    case 'SET_IS_SAVING':
      return { ...state, isSaving: action.saving };
    case 'SET_LAST_SAVED':
      return { ...state, lastSaved: action.weighing };
    case 'CLEAR_FIELDS':
      return { ...state, currentCargoName: '', currentSender: '', currentReceiver: '', currentNotes: '' };
    case 'RESET':
      return initialWeighingState;
    default:
      return state;
  }
}

export type { WeighingAction };