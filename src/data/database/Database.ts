import { Weighing, WeighingMode, WeighingStatus, WeightUnit } from '../../domain/entities/Weighing';
import { LogEntry, LogLevel, LogType } from '../../domain/entities/LogEntry';
import { ScaleDevice, DeviceType } from '../../domain/entities/ScaleDevice';
import { AppSettings, DEFAULT_SETTINGS } from '../../domain/entities/AppSettings';

// SQLite polyfill for environments without native SQLite
interface MockDatabase {
  execAsync: (sql: string) => Promise<void>;
  getAllAsync: (sql: string, params?: any[]) => Promise<any[]>;
  getFirstAsync: (sql: string, params?: any[]) => Promise<any>;
  runAsync: (sql: string, params?: any[]) => Promise<{ lastInsertRowId: number; changes: number }>;
}

let db: MockDatabase | null = null;

async function getDb(): Promise<MockDatabase> {
  if (db) return db;

  try {
    const SQLite = require('expo-sqlite');
    db = await SQLite.openDatabaseAsync('weighing_journal.db');
    await runMigrations();
    return db!;
  } catch {
    // Fallback in-memory store for environments without SQLite
    db = createMemoryDb();
    return db;
  }
}

// In-memory fallback with basic SQL filtering
function createMemoryDb(): MockDatabase {
  const stores: Record<string, any[]> = {
    weighings: [],
    logs: [],
    devices: [],
    settings: Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({
      key,
      value: String(value),
    })),
  };

  let logIdCounter = 1;

  function applyWhere(rows: any[], whereClause: string, params: any[]): any[] {
    if (!whereClause) return rows;
    // Парсим простые условия вида: column = ?, column >= ?, column <= ?, column LIKE ?
    const conditions = whereClause.split(' AND ').map((c) => c.trim());
    return rows.filter((row) => {
      return conditions.every((cond) => {
        const match = cond.match(/(\w+)\s*(>=|<=|!=|LIKE|=)\s*\?/i);
        if (!match) return true;
        const [, col, op] = match;
        const val = params.shift();
        const rowVal = row[col];
        switch (op.toUpperCase()) {
          case '=': return rowVal === val;
          case '!=': return rowVal !== val;
          case '>=': return rowVal >= val;
          case '<=': return rowVal <= val;
          case 'LIKE': {
            if (typeof rowVal !== 'string') return false;
            const pattern = String(val).replace(/%/g, '.*');
            return new RegExp(`^${pattern}$`, 'i').test(rowVal);
          }
          default: return true;
        }
      });
    });
  }

  function applyOrderBy(rows: any[], orderClause: string): any[] {
    if (!orderClause) return rows;
    const parts = orderClause.split(',').map((p) => p.trim());
    const sorted = [...rows];
    for (let i = parts.length - 1; i >= 0; i--) {
      const m = parts[i].match(/(\w+)\s*(DESC|ASC)?/i);
      if (!m) continue;
      const col = m[1];
      const dir = m[2]?.toUpperCase() === 'DESC' ? -1 : 1;
      sorted.sort((a, b) => {
        if (a[col] < b[col]) return -1 * dir;
        if (a[col] > b[col]) return 1 * dir;
        return 0;
      });
    }
    return sorted;
  }

  function applyLimit(rows: any[], limitClause: string, params: any[]): any[] {
    if (!limitClause) return rows;
    const m = limitClause.match(/LIMIT\s+(\?|\d+)/i);
    if (!m) return rows;
    const limit = m[1] === '?' ? Number(params.shift()) : parseInt(m[1], 10);
    return rows.slice(0, limit);
  }

  function parseSelect(sql: string, params: any[]): any[] {
    const tableMatch = sql.match(/FROM\s+(\w+)/i);
    if (!tableMatch) return [];
    const table = tableMatch[1].toLowerCase();

    let rows: any[] = [];
    if (table === 'weighings') rows = [...stores.weighings];
    else if (table === 'logs') rows = [...stores.logs];
    else if (table === 'devices') rows = [...stores.devices];
    else if (table === 'settings') rows = [...stores.settings];
    else return [];

    const whereMatch = sql.match(/WHERE\s+(.+?)(?:\s+ORDER\s+BY|\s+LIMIT|$)/i);
    if (whereMatch) {
      const whereClause = whereMatch[1].trim();
      rows = applyWhere(rows, whereClause, params);
    }

    const orderMatch = sql.match(/ORDER\s+BY\s+(.+?)(?:\s+LIMIT|$)/i);
    if (orderMatch) {
      rows = applyOrderBy(rows, orderMatch[1].trim());
    }

    const limitMatch = sql.match(/LIMIT\s+(\?|\d+)/i);
    if (limitMatch) {
      rows = applyLimit(rows, limitMatch[0], params);
    }

    // Handle aggregate functions: COUNT(*), COALESCE(SUM(weight), 0)
    const aggMatch = sql.match(/(COUNT|SUM)\((\w+|\*)\)/i);
    if (aggMatch) {
      const func = aggMatch[1].toUpperCase();
      const col = aggMatch[2];
      if (func === 'COUNT') {
        return [{ count: rows.length }];
      }
      if (func === 'SUM') {
        const total = rows.reduce((s, r) => s + (r[col] || 0), 0);
        return [{ total }];
      }
    }

    const isCount = /COUNT\s*\(\*/i.test(sql);
    if (isCount) {
      return [{ count: rows.length }];
    }

    return rows;
  }

  const memoryDb: MockDatabase = {
    execAsync: async (sql: string) => {
      if (sql.includes('CREATE TABLE')) {
        // Tables already exist in memory
      }
    },
    getAllAsync: async (sql: string, params?: any[]) => {
      const p = params ? [...params] : [];
      return parseSelect(sql, p);
    },
    getFirstAsync: async (sql: string, params?: any[]) => {
      const p = params ? [...params] : [];
      const results = parseSelect(sql, p);
      return results[0] || null;
    },
    runAsync: async (sql: string, params?: any[]) => {
      if (sql.includes('INSERT INTO weighings')) {
        const entry = {
          id: params?.[0],
          weight: params?.[1],
          unit: params?.[2],
          timestamp: params?.[3],
          mode: params?.[4],
          cargoName: params?.[5],
          sender: params?.[6],
          receiver: params?.[7],
          notes: params?.[8],
          protocol: params?.[9],
          status: params?.[10],
          deviceId: params?.[11],
          deviceName: params?.[12],
          rawData: params?.[13],
          createdAt: params?.[14],
        };
        stores.weighings.push(entry);
      } else if (sql.includes('INSERT INTO logs')) {
        const entry = {
          id: logIdCounter++,
          level: params?.[0],
          type: params?.[1],
          message: params?.[2],
          details: params?.[3],
          deviceId: params?.[4],
          timestamp: params?.[5],
        };
        stores.logs.push(entry);
      } else if (sql.includes('INSERT INTO devices')) {
        const entry = {
          id: params?.[0],
          name: params?.[1],
          type: params?.[2],
          rssi: params?.[3],
          isConnected: params?.[4] === 1,
          isFavorite: params?.[5] === 1,
          lastConnected: params?.[6],
        };
        stores.devices.push(entry);
      } else if (sql.includes('INSERT OR REPLACE INTO settings')) {
        const existing = stores.settings.findIndex((s) => s.key === params?.[0]);
        if (existing >= 0) {
          stores.settings[existing].value = params?.[1];
        } else {
          stores.settings.push({ key: params?.[0], value: String(params?.[1]) });
        }
      } else if (sql.includes('UPDATE devices')) {
        const setMatch = sql.match(/SET\s+(.+?)\s+WHERE/i);
        const whereMatch = sql.match(/WHERE\s+(.+)$/i);
        if (setMatch && whereMatch) {
          const sets = setMatch[1].split(',').map((s) => s.trim().split('='));
          // Find matching rows
          const allDevices = stores.devices;
          allDevices.forEach((device) => {
            const cond = whereMatch[1].trim().replace(/\?/g, () => String(params?.shift() || ''));
            const [col, val] = cond.split('=').map((s) => s.trim());
            if (device[col] === val || device[col] === Number(val)) {
              sets.forEach(([key, _val]) => {
                const k = key.trim();
                const v = params?.shift();
                if (k === 'isConnected') device[k] = v === 1;
                else if (k === 'lastConnected') device[k] = v;
                else device[k] = v;
              });
            }
          });
        }
      } else if (sql.includes('DELETE FROM weighings')) {
        stores.weighings = [];
      } else if (sql.includes('DELETE FROM logs')) {
        stores.logs = [];
      } else if (sql.includes('DELETE FROM devices')) {
        stores.devices = [];
      } else if (sql.includes('DELETE FROM settings')) {
        stores.settings = Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({
          key,
          value: String(value),
        }));
      }

      return { lastInsertRowId: 1, changes: 1 };
    },
  };

  return memoryDb;
}

async function runMigrations(): Promise<void> {
  const database = db!;

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS weighings (
      id TEXT PRIMARY KEY,
      weight REAL NOT NULL,
      unit TEXT NOT NULL DEFAULT 'kg',
      timestamp INTEGER NOT NULL,
      mode TEXT NOT NULL DEFAULT 'manual',
      cargoName TEXT DEFAULT '',
      sender TEXT DEFAULT '',
      receiver TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      protocol INTEGER DEFAULT 1,
      status TEXT DEFAULT 'saved',
      deviceId TEXT DEFAULT '',
      deviceName TEXT DEFAULT '',
      rawData TEXT DEFAULT '',
      createdAt INTEGER NOT NULL
    );
  `);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level TEXT NOT NULL,
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      details TEXT,
      deviceId TEXT,
      timestamp INTEGER NOT NULL
    );
  `);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      rssi INTEGER,
      isConnected INTEGER DEFAULT 0,
      isFavorite INTEGER DEFAULT 0,
      lastConnected INTEGER
    );
  `);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Create indexes
  await database.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_weighings_timestamp ON weighings(timestamp);
    CREATE INDEX IF NOT EXISTS idx_weighings_deviceId ON weighings(deviceId);
    CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON logs(timestamp);
  `);
}

// ====== Repository Implementations ======

export class WeighingRepository {
  async getAll(): Promise<Weighing[]> {
    const database = await getDb();
    const rows = await database.getAllAsync(
      'SELECT * FROM weighings ORDER BY timestamp DESC'
    );
    return rows.map(mapRowToWeighing);
  }

  async getById(id: string): Promise<Weighing | null> {
    const database = await getDb();
    const row = await database.getFirstAsync(
      'SELECT * FROM weighings WHERE id = ?',
      [id]
    );
    return row ? mapRowToWeighing(row) : null;
  }

  async getFiltered(filters: {
    dateFrom?: number;
    dateTo?: number;
    protocol?: number;
    deviceId?: string;
    status?: string;
    mode?: string;
    search?: string;
  }): Promise<Weighing[]> {
    const database = await getDb();
    const conditions: string[] = [];
    const params: any[] = [];

    if (filters.dateFrom) {
      conditions.push('timestamp >= ?');
      params.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      conditions.push('timestamp <= ?');
      params.push(filters.dateTo);
    }
    if (filters.protocol) {
      conditions.push('protocol = ?');
      params.push(filters.protocol);
    }
    if (filters.deviceId) {
      conditions.push('deviceId = ?');
      params.push(filters.deviceId);
    }
    if (filters.status) {
      conditions.push('status = ?');
      params.push(filters.status);
    }
    if (filters.mode) {
      conditions.push('mode = ?');
      params.push(filters.mode);
    }
    if (filters.search) {
      conditions.push(
        '(cargoName LIKE ? OR sender LIKE ? OR receiver LIKE ? OR notes LIKE ?)'
      );
      const q = `%${filters.search}%`;
      params.push(q, q, q, q);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await database.getAllAsync(
      `SELECT * FROM weighings ${where}`,
      params
    );
    return rows.map(mapRowToWeighing);
  }

  async insert(weighing: Weighing): Promise<void> {
    const database = await getDb();
    await database.runAsync(
      `INSERT INTO weighings (id, weight, unit, timestamp, mode, cargoName, sender, receiver, notes, protocol, status, deviceId, deviceName, rawData, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        weighing.id,
        weighing.weight,
        weighing.unit,
        weighing.timestamp,
        weighing.mode,
        weighing.cargoName,
        weighing.sender,
        weighing.receiver,
        weighing.notes,
        weighing.protocol,
        weighing.status,
        weighing.deviceId,
        weighing.deviceName,
        weighing.rawData,
        weighing.createdAt,
      ]
    );
  }

  async update(weighing: Weighing): Promise<void> {
    const database = await getDb();
    await database.runAsync(
      `UPDATE weighings SET weight=?, unit=?, timestamp=?, mode=?, cargoName=?, sender=?, receiver=?, notes=?, protocol=?, status=?, deviceId=?, deviceName=?, rawData=?
       WHERE id=?`,
      [
        weighing.weight,
        weighing.unit,
        weighing.timestamp,
        weighing.mode,
        weighing.cargoName,
        weighing.sender,
        weighing.receiver,
        weighing.notes,
        weighing.protocol,
        weighing.status,
        weighing.deviceId,
        weighing.deviceName,
        weighing.rawData,
        weighing.id,
      ]
    );
  }

  async delete(id: string): Promise<void> {
    const database = await getDb();
    await database.runAsync('DELETE FROM weighings WHERE id = ?', [id]);
  }

  async deleteAll(): Promise<void> {
    const database = await getDb();
    await database.execAsync('DELETE FROM weighings');
  }

  async getCount(): Promise<number> {
    const database = await getDb();
    const row = await database.getFirstAsync('SELECT COUNT(*) as count FROM weighings');
    return row?.count ?? 0;
  }

  async getTotalWeight(filters?: { dateFrom?: number; dateTo?: number }): Promise<number> {
    const database = await getDb();
    const conditions: string[] = [];
    const params: any[] = [];

    if (filters?.dateFrom) {
      conditions.push('timestamp >= ?');
      params.push(filters.dateFrom);
    }
    if (filters?.dateTo) {
      conditions.push('timestamp <= ?');
      params.push(filters.dateTo);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const row = await database.getFirstAsync(
      `SELECT COALESCE(SUM(weight), 0) as total FROM weighings ${where}`,
      params
    );
    return row?.total ?? 0;
  }
}

export class LogRepository {
  async getAll(filters?: {
    level?: string;
    type?: string;
    dateFrom?: number;
    dateTo?: number;
  }): Promise<LogEntry[]> {
    const database = await getDb();
    const conditions: string[] = [];
    const params: any[] = [];

    if (filters?.level) {
      conditions.push('level = ?');
      params.push(filters.level);
    }
    if (filters?.type) {
      conditions.push('type = ?');
      params.push(filters.type);
    }
    if (filters?.dateFrom) {
      conditions.push('timestamp >= ?');
      params.push(filters.dateFrom);
    }
    if (filters?.dateTo) {
      conditions.push('timestamp <= ?');
      params.push(filters.dateTo);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await database.getAllAsync(
      `SELECT * FROM logs ${where} ORDER BY timestamp DESC`,
      params
    );
    return rows.map(mapRowToLogEntry);
  }

  async insert(entry: Omit<LogEntry, 'id'>): Promise<number> {
    const database = await getDb();
    const result = await database.runAsync(
      `INSERT INTO logs (level, type, message, details, deviceId, timestamp)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [entry.level, entry.type, entry.message, entry.details ?? null, entry.deviceId ?? null, entry.timestamp]
    );
    return result.lastInsertRowId;
  }

  async deleteAll(): Promise<void> {
    const database = await getDb();
    await database.execAsync('DELETE FROM logs');
  }

  async getRecent(limit: number): Promise<LogEntry[]> {
    const database = await getDb();
    const rows = await database.getAllAsync(
      'SELECT * FROM logs ORDER BY timestamp DESC LIMIT ?',
      [limit]
    );
    return rows.map(mapRowToLogEntry);
  }
}

export class DeviceRepository {
  async getAll(): Promise<ScaleDevice[]> {
    const database = await getDb();
    const rows = await database.getAllAsync('SELECT * FROM devices ORDER BY isFavorite DESC, name ASC');
    return rows.map(mapRowToDevice);
  }

  async getById(id: string): Promise<ScaleDevice | null> {
    const database = await getDb();
    const row = await database.getFirstAsync('SELECT * FROM devices WHERE id = ?', [id]);
    return row ? mapRowToDevice(row) : null;
  }

  async save(device: ScaleDevice): Promise<void> {
    const database = await getDb();
    await database.runAsync(
      `INSERT OR REPLACE INTO devices (id, name, type, rssi, isConnected, isFavorite, lastConnected)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        device.id,
        device.name,
        device.type,
        device.rssi ?? null,
        device.isConnected ? 1 : 0,
        device.isFavorite ? 1 : 0,
        device.lastConnected ?? null,
      ]
    );
  }

  async delete(id: string): Promise<void> {
    const database = await getDb();
    await database.runAsync('DELETE FROM devices WHERE id = ?', [id]);
  }

  async setFavorite(id: string, favorite: boolean): Promise<void> {
    const database = await getDb();
    await database.runAsync('UPDATE devices SET isFavorite = ? WHERE id = ?', [favorite ? 1 : 0, id]);
  }

  async updateConnectionStatus(id: string, isConnected: boolean): Promise<void> {
    const database = await getDb();
    await database.runAsync(
      'UPDATE devices SET isConnected = ?, lastConnected = ? WHERE id = ?',
      [isConnected ? 1 : 0, isConnected ? Date.now() : null, id]
    );
  }
}

export class SettingsRepository {
  async getAll(): Promise<AppSettings> {
    const database = await getDb();
    const rows = await database.getAllAsync('SELECT * FROM settings');
    const settings = { ...DEFAULT_SETTINGS };

    for (const row of rows) {
      const key = row.key as keyof AppSettings;
      const value = row.value;

      if (key in settings) {
        const current = settings[key];
        if (typeof current === 'boolean') {
          (settings as any)[key] = value === 'true';
        } else if (typeof current === 'number') {
          (settings as any)[key] = parseFloat(value);
        } else {
          (settings as any)[key] = value;
        }
      }
    }

    return settings;
  }

  async get(key: string): Promise<string | null> {
    const database = await getDb();
    const row = await database.getFirstAsync('SELECT value FROM settings WHERE key = ?', [key]);
    return row?.value ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    const database = await getDb();
    await database.runAsync(
      'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
      [key, value]
    );
  }

  async setMultiple(settings: Partial<AppSettings>): Promise<void> {
    for (const [key, value] of Object.entries(settings)) {
      await this.set(key, String(value));
    }
  }

  async reset(): Promise<void> {
    const database = await getDb();
    await database.execAsync('DELETE FROM settings');
    // Re-insert defaults
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await database.runAsync(
        'INSERT INTO settings (key, value) VALUES (?, ?)',
        [key, String(value)]
      );
    }
  }
}

// ====== Mappers ======

function mapRowToWeighing(row: any): Weighing {
  return {
    id: row.id,
    weight: row.weight,
    unit: row.unit as WeightUnit,
    timestamp: row.timestamp,
    mode: row.mode as WeighingMode,
    cargoName: row.cargoName ?? '',
    sender: row.sender ?? '',
    receiver: row.receiver ?? '',
    notes: row.notes ?? '',
    protocol: row.protocol as 1 | 2 | 3,
    status: row.status as WeighingStatus,
    deviceId: row.deviceId ?? '',
    deviceName: row.deviceName ?? '',
    rawData: row.rawData ?? '',
    createdAt: row.createdAt,
  };
}

function mapRowToLogEntry(row: any): LogEntry {
  return {
    id: row.id,
    level: row.level as LogLevel,
    type: row.type as LogType,
    message: row.message,
    details: row.details ?? undefined,
    deviceId: row.deviceId ?? undefined,
    timestamp: row.timestamp,
  };
}

function mapRowToDevice(row: any): ScaleDevice {
  return {
    id: row.id,
    name: row.name,
    type: row.type as DeviceType,
    rssi: row.rssi ?? undefined,
    isConnected: row.isConnected === 1,
    isFavorite: row.isFavorite === 1,
    lastConnected: row.lastConnected ?? undefined,
  };
}

// ====== Logger ======

export class Logger {
  private repo: LogRepository;

  constructor() {
    this.repo = new LogRepository();
  }

  async info(type: LogEntry['type'], message: string, details?: string, deviceId?: string) {
    await this.repo.insert({ level: 'info', type, message, details, deviceId, timestamp: Date.now() });
  }

  async warn(type: LogEntry['type'], message: string, details?: string, deviceId?: string) {
    await this.repo.insert({ level: 'warn', type, message, details, deviceId, timestamp: Date.now() });
  }

  async error(type: LogEntry['type'], message: string, details?: string, deviceId?: string) {
    await this.repo.insert({ level: 'error', type, message, details, deviceId, timestamp: Date.now() });
  }
}

export const logger = new Logger();