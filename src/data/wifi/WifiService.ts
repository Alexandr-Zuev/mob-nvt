/**
 * Wi-Fi Service - connection to ESP8266 scales over HTTP.
 *
 * ESP8266 serves weight as plain text / JSON at GET /weight (fallback: /).
 * The service polls the endpoint at a fixed interval and parses
 * ASCII weight strings like "123.45kg\n".
 *
 * Architecture:
 *   WifiService (public API)
 *     -> HttpClient (fetch + polling)
 *       -> parseWeightFromAscii
 */

import { logger } from '../database/Database';
import {
  DEFAULT_WIFI_PORT,
  CONNECTION_TIMEOUT_MS,
  POLL_INTERVAL_MS,
  ESP8266_WEIGHT_ENDPOINT,
  ESP8266_ROOT_ENDPOINT,
} from '../../constants/wifiConstants';
import { parseWeightFromAscii } from '../../utils/asciiParser';

// Types

/** Wi-Fi device for connection */
export interface WifiPeripheral {
  id: string;           // IP address or hostname
  name: string | null;
  port: number;
  isConnected?: boolean;
  isFavorite?: boolean;
}

/** Wi-Fi event callbacks */
export interface WifiCallbacks {
  onDeviceFound: (device: WifiPeripheral) => void;
  onConnected: (device: WifiPeripheral) => void;
  onDisconnected: (deviceId: string) => void;
  onDataReceived: (rawData: string, weight: number | null) => void;
  onError: (error: string) => void;
}

// HttpClient - fetch + polling

class HttpClient {
  private connected: boolean = false;
  private connectedDeviceId: string | null = null;
  private connectedDeviceName: string | null = null;
  private connectedPort: number = DEFAULT_WIFI_PORT;
  private activeEndpoint: string = ESP8266_WEIGHT_ENDPOINT;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private consecutiveErrors: number = 0;

  private onConnectedCallback: ((device: WifiPeripheral) => void) | null = null;
  private onDisconnectedCallback: ((deviceId: string) => void) | null = null;
  private onDataCallback: ((rawData: string) => void) | null = null;
  private onErrorCallback: ((error: string) => void) | null = null;

  /** Max consecutive poll failures before disconnect is reported */
  private static MAX_POLL_ERRORS = 5;

  /**
   * Connects to ESP8266: probes /weight then /, starts polling.
   */
  async connect(host: string, port: number): Promise<void> {
    const endpoints = [ESP8266_WEIGHT_ENDPOINT, ESP8266_ROOT_ENDPOINT];
    let lastError: Error | null = null;
    let workingEndpoint: string | null = null;
    let firstData: string | null = null;

    for (const endpoint of endpoints) {
      try {
        const data = await this.fetchWeight(host, port, endpoint);
        workingEndpoint = endpoint;
        firstData = data;
        break;
      } catch (err: any) {
        lastError = err;
      }
    }

    if (!workingEndpoint) {
      throw lastError || new Error('ESP8266 not responding');
    }

    this.connected = true;
    this.connectedDeviceId = host;
    this.connectedPort = port;
    this.activeEndpoint = workingEndpoint;
    this.consecutiveErrors = 0;

    if (firstData !== null) {
      this.onDataCallback?.(firstData);
    }

    this.startPolling(host, port);
  }

  /**
   * Single HTTP GET to the weight endpoint.
   */
  private async fetchWeight(host: string, port: number, endpoint: string): Promise<string> {
    const url = `http://${host}:${port}${endpoint}`;
    const controller = new AbortController();
    const abortTimer = setTimeout(() => controller.abort(), CONNECTION_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'text/plain, application/json, */*' },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return await response.text();
    } finally {
      clearTimeout(abortTimer);
    }
  }

  /**
   * Polling loop.
   */
  private startPolling(host: string, port: number): void {
    const poll = async () => {
      if (!this.connected) return;

      try {
        const data = await this.fetchWeight(host, port, this.activeEndpoint);
        this.consecutiveErrors = 0;
        this.onDataCallback?.(data);
      } catch {
        this.consecutiveErrors++;
        if (this.consecutiveErrors >= HttpClient.MAX_POLL_ERRORS) {
          this.onErrorCallback?.(
            `Устройство ${host} не отвечает (${HttpClient.MAX_POLL_ERRORS} попыток подряд)`
          );
          await this.disconnect();
          return;
        }
      }

      if (this.connected) {
        this.pollTimer = setTimeout(poll, POLL_INTERVAL_MS);
      }
    };

    poll();
  }

  /**
   * Disconnects and stops polling.
   */
  async disconnect(): Promise<void> {
    const wasConnected = this.connected;
    this.connected = false;

    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }

    const deviceId = this.connectedDeviceId;
    this.connectedDeviceId = null;
    this.connectedDeviceName = null;
    this.consecutiveErrors = 0;

    if (wasConnected && deviceId) {
      this.onDisconnectedCallback?.(deviceId);
      logger.info('connection', `Disconnected from ${deviceId}`);
    }
  }

  // Callback setters
  setOnConnected(cb: (device: WifiPeripheral) => void) {
    this.onConnectedCallback = cb;
  }

  setOnDisconnected(cb: (deviceId: string) => void) {
    this.onDisconnectedCallback = cb;
  }

  setOnError(cb: (error: string) => void) {
    this.onErrorCallback = cb;
  }

  setDataCallback(cb: (rawData: string) => void) {
    this.onDataCallback = cb;
  }

  // Getters
  get isConnected(): boolean {
    return this.connected;
  }

  get deviceConnectedId(): string | null {
    return this.connectedDeviceId;
  }

  get deviceConnectedPort(): number {
    return this.connectedPort;
  }

  setDeviceName(name: string) {
    this.connectedDeviceName = name;
  }

  async destroy(): Promise<void> {
    await this.disconnect();
    this.onConnectedCallback = null;
    this.onDisconnectedCallback = null;
    this.onDataCallback = null;
    this.onErrorCallback = null;
  }
}

// WifiService - public API

export class WifiService {
  private client: HttpClient;
  private callbacks: Partial<WifiCallbacks> = {};
  private dataBuffer: string = '';

  constructor() {
    this.client = new HttpClient();

    this.client.setOnConnected((device) => {
      this.callbacks.onConnected?.(device);
    });
    this.client.setOnDisconnected((deviceId) => {
      this.callbacks.onDisconnected?.(deviceId);
    });
    this.client.setOnError((error) => {
      this.callbacks.onError?.(error);
    });
    this.client.setDataCallback((rawData) => {
      this.handleIncomingData(rawData);
    });
  }

  /**
   * Buffer incoming data and emit complete lines with parsed weight.
   */
  private handleIncomingData(rawData: string) {
    this.dataBuffer += rawData;

    const lines = this.dataBuffer.split('\n');
    this.dataBuffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const weight = parseWeightFromAscii(trimmed);
      this.callbacks.onDataReceived?.(trimmed, weight);
    }

    // Single line without newline separator (some scales don't send \n)
    if (this.dataBuffer.trim() && !this.dataBuffer.includes('\n')) {
      const trimmed = this.dataBuffer.trim();
      const weight = parseWeightFromAscii(trimmed);
      if (weight !== null && weight > 0) {
        this.callbacks.onDataReceived?.(trimmed, weight);
        this.dataBuffer = '';
      }
    }
  }

  setCallbacks(cb: Partial<WifiCallbacks>) {
    this.callbacks = cb;
  }

  /**
   * Connect to device by IP and port.
   * Accepts both WifiPeripheral ({port}) and ScaleDevice ({wifiPort}).
   */
  async connect(peripheral: WifiPeripheral & { wifiPort?: number }): Promise<boolean> {
    const port = peripheral.port || (peripheral as any).wifiPort || DEFAULT_WIFI_PORT;

    try {
      this.client.setDeviceName(peripheral.name || '');
      await this.client.connect(peripheral.id, port);
      return true;
    } catch (err: any) {
      const msg = `Ошибка подключения к ${peripheral.id}:${port} — ${err?.message || String(err)}`;
      this.callbacks.onError?.(msg);
      logger.error('connection', msg);
      return false;
    }
  }

  async disconnect(): Promise<void> {
    await this.client.disconnect();
    this.dataBuffer = '';
  }

  /**
   * Data arrives via onDataReceived callback; kept for API compatibility.
   */
  async readWeightData(): Promise<number | null> {
    return null;
  }

  async readCharacteristic(): Promise<string | null> {
    return null;
  }

  async writeCharacteristic(_data: string | number): Promise<boolean> {
    // ESP8266 HTTP mode is read-only
    return false;
  }

  async destroy(): Promise<void> {
    await this.client.destroy();
    this.dataBuffer = '';
    this.callbacks = {};
  }

  get isConnected(): boolean {
    return this.client.isConnected;
  }

  getConnectedDeviceId(): string | null {
    return this.client.deviceConnectedId;
  }

  getServiceUuids(): { service: string; characteristic: string } {
    return {
      service: 'HTTP',
      characteristic: String(this.client.deviceConnectedPort || DEFAULT_WIFI_PORT),
    };
  }
}

// Singleton

export const wifiService = new WifiService();
