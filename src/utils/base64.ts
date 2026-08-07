/**
 * Base64 утилиты без зависимости от Node.js Buffer
 * Работает в React Native (Hermes/JSC) без полифилов
 */

/**
 * Декодирует base64 строку в Uint8Array
 * Использует встроенный atob (доступен в RN через полифил или глобально)
 */
export const base64ToBytes = (base64: string): Uint8Array => {
  // В React Native atob доступен глобально (полифил в metro)
  const binary = typeof atob !== 'undefined' 
    ? atob(base64) 
    : require('base64-js').toByteArray(base64);
  
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

/**
 * Кодирует Uint8Array/числовой массив в base64
 */
export const bytesToBase64 = (bytes: Uint8Array | number[]): string => {
  const uint8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < uint8.length; i++) {
    binary += String.fromCharCode(uint8[i]);
  }
  return typeof btoa !== 'undefined'
    ? btoa(binary)
    : require('base64-js').fromByteArray(uint8);
};

/**
 * Парсит float32 (little-endian) из base64 строки
 * Ожидает минимум 4 байта
 */
export const parseFloat32FromBase64 = (base64: string | null): number => {
  try {
    if (!base64) return 0;
    const bytes = base64ToBytes(base64);
    if (bytes.length < 4) return 0;
    
    // Float32Array требует выровненный буфер
    const buffer = new ArrayBuffer(4);
    const view = new Uint8Array(buffer);
    view.set(bytes.slice(0, 4));
    const floatView = new Float32Array(buffer);
    
    return Math.round(floatView[0] * 100) / 100;
  } catch {
    return 0;
  }
};

/**
 * Парсит вес из разных форматов BLE данных
 * Универсальная функция для ble-manager (строка байт) и ble-plx (base64)
 */
export const parseWeightFromBLE = (data: any): number => {
  try {
    if (typeof data === 'number') return Math.round(data * 100) / 100;

    if (typeof data === 'string') {
      // Проверяем, похоже ли на base64 (содержит +, /, = или длины кратные 4)
      const looksLikeBase64 = /^[A-Za-z0-9+/]+=*$/.test(data) && data.length % 4 === 0;
      
      if (looksLikeBase64 && data.length >= 4) {
        // ble-plx формат: base64
        return parseFloat32FromBase64(data);
      }
      
      // ble-manager формат: "1,2,3,4" или просто число
      const bytes = data.split(',').map(Number);
      if (bytes.length >= 4) {
        const buffer = new ArrayBuffer(4);
        const view = new Uint8Array(buffer);
        view.set(bytes.slice(0, 4));
        const floatView = new Float32Array(buffer);
        return Math.round(floatView[0] * 100) / 100;
      }
      
      const parsed = parseFloat(data);
      return isNaN(parsed) ? 0 : Math.round(parsed * 100) / 100;
    }

    return 0;
  } catch {
    return 0;
  }
};
