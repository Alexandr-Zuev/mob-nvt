import { ScaleDevice } from '../../domain/entities/ScaleDevice';

export interface IDeviceRepository {
  getAll(): Promise<ScaleDevice[]>;
  getById(id: string): Promise<ScaleDevice | null>;
  save(device: ScaleDevice): Promise<void>;
  delete(id: string): Promise<void>;
  setFavorite(id: string, favorite: boolean): Promise<void>;
  updateConnectionStatus(id: string, isConnected: boolean): Promise<void>;
}