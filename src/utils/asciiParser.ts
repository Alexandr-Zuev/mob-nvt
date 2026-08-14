/**
 * ASCII Parser — парсер веса из ASCII-строк Bluetooth Classic
 *
 * Поддерживаемые форматы данных от CSR BC417:
 * - "123.45kg\n"
 * - "123.45кг\n"
 * - "123.45\n"
 * - "123.45"
 * - "123.45 kg"
 * - "123,45kg" (европейский формат)
 * - "ST,GS,123.45" (упрощённый протокол)
 * - "ww 123.45" (упрощённый протокол)
 * - "wn123.45" (упрощённый протокол)
 */

import { WEIGHT_ASCII_REGEX } from '../constants/bluetoothConstants';

/**
 * Нормализует числовую строку: заменяет запятую на точку
 */
function normalizeNumber(str: string): string {
  return str.replace(',', '.');
}

/**
 * Извлекает числовое значение из строки
 */
function extractNumber(str: string): number | null {
  // Ищем число (возможно с десятичной точкой/запятой)
  const match = str.match(/(-?\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  return parseFloat(normalizeNumber(match[1]));
}

/**
 * Парсит вес из ASCII строки, приходящей от Bluetooth Classic весов
 *
 * Форматы:
 * - "123.45kg\n" → 123.45
 * - "123,45кг\n" → 123.45
 * - "123.45\n" → 123.45
 * - "ST,GS,123.45" → 123.45
 * - "ww 123.45" → 123.45
 * - "wn123.45" → 123.45
 *
 * @param rawData — строка данных с весов
 * @returns вес в кг или null, если не удалось распарсить
 */
export function parseWeightFromAscii(rawData: string): number | null {
  try {
    if (!rawData || typeof rawData !== 'string') return null;

    const trimmed = rawData.trim();
    if (!trimmed) return null;

    // Пытаемся найти число в строке
    const number = extractNumber(trimmed);
    if (number === null) return null;

    // Округляем до 2 знаков
    return Math.round(number * 100) / 100;
  } catch {
    return null;
  }
}

/**
 * Полное парсинг результата для ASCII протокола
 */
export function parseAsciiData(rawData: string): {
  success: boolean;
  weight: number | null;
  rawData: string;
  protocol: 'ascii';
  error?: string;
} {
  const trimmed = rawData.trim();

  if (!trimmed) {
    return {
      success: false,
      weight: null,
      rawData: trimmed,
      protocol: 'ascii',
      error: 'EMPTY_DATA',
    };
  }

  const weight = parseWeightFromAscii(trimmed);

  if (weight === null) {
    return {
      success: false,
      weight: null,
      rawData: trimmed,
      protocol: 'ascii',
      error: 'CANNOT_PARSE',
    };
  }

  if (weight > 5000) {
    return {
      success: false,
      weight,
      rawData: trimmed,
      protocol: 'ascii',
      error: 'WEIGHT_EXCEEDS_LIMIT',
    };
  }

  return {
    success: true,
    weight,
    rawData: trimmed,
    protocol: 'ascii',
  };
}

/**
 * Определяет, похоже ли сообщение на строку веса
 */
export function isWeightMessage(rawData: string): boolean {
  try {
    return parseWeightFromAscii(rawData) !== null;
  } catch {
    return false;
  }
}
