/**
 * Константы для Bluetooth Classic (CSR BC417)
 * RFCOMM канал по умолчанию для весов — 1
 */
export const DEFAULT_RFCOMM_CHANNEL = 1;

/**
 * Регулярное выражение для валидации MAC-адреса
 */
export const MAC_ADDRESS_REGEX = /^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/;

/**
 * Регулярное выражение для обнаружения веса в ASCII формате: "123.45kg\n"
 */
export const WEIGHT_ASCII_REGEX = /(\d+\.?\d*)\s*(?:кг|kg|Kg|KG)?/i;

/**
 * Профиль Bluetooth Classic для весов — SPP (Serial Port Profile)
 */
export const BLUETOOTH_PROFILE_SPP = 'SPP';

/**
 * Максимальное количество попыток переподключения
 */
export const MAX_RECONNECT_ATTEMPTS = 3;

/**
 * Таймаут подключения к RFCOMM каналу (мс)
 */
export const CONNECTION_TIMEOUT_MS = 10000;

/**
 * Интервал опроса веса при отсутствии потока данных (мс)
 */
export const POLL_INTERVAL_MS = 500;
