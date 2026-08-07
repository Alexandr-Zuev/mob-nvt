/**
 * Единые UUID константы для BLE (совместимо с ESP32 / Aranacorp)
 * Используйте эти константы во всем приложении вместо дублирования
 */
export const BLE_SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
export const BLE_CHAR_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';

/**
 * Нормализация UUID к верхнему регистру для сравнения (iOS/Android могут возвращать в разном регистре)
 */
export const normalizeUuid = (uuid: string): string => uuid.toLowerCase();

/**
 * Проверка соответствия UUID сервиса/характеристики
 */
export const matchesServiceUuid = (uuid: string): boolean =>
  normalizeUuid(uuid) === normalizeUuid(BLE_SERVICE_UUID);

export const matchesCharUuid = (uuid: string): boolean =>
  normalizeUuid(uuid) === normalizeUuid(BLE_CHAR_UUID);