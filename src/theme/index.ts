export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceLight: string;
  cardBackground: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  accent: string;
  success: string;
  warning: string;
  error: string;
}

export const darkTheme: ThemeColors = {
  bg: '#0B0F1A',
  surface: '#141927',
  surfaceLight: '#1A2035',
  cardBackground: '#1A2035',
  text: '#FFFFFF',
  textSecondary: '#8892B0',
  textTertiary: '#5C6B8A',
  border: '#1E2640',
  accent: '#5C7CFA',
  success: '#00E5A0',
  warning: '#FFB300',
  error: '#FF5252',
};

export const lightTheme: ThemeColors = {
  bg: '#F0F2F5',
  surface: '#FFFFFF',
  surfaceLight: '#F8F9FB',
  cardBackground: '#FFFFFF',
  text: '#1A1A2E',
  textSecondary: '#6B7280',
  textTertiary: '#9CA3AF',
  border: '#E5E7EB',
  accent: '#5C7CFA',
  success: '#00C88A',
  warning: '#FF9800',
  error: '#EF4444',
};

export function getTheme(isDark: boolean): ThemeColors {
  return isDark ? darkTheme : lightTheme;
}

export function getFontSize(size: 'small' | 'medium' | 'large'): number {
  switch (size) {
    case 'small': return 14;
    case 'medium': return 16;
    case 'large': return 18;
    default: return 16;
  }
}

// Protocol metadata
export const protocolMeta: Record<number, { name: string; color: string; icon: string }> = {
  1: { name: 'Протокол 1', color: '#5C7CFA', icon: '🔵' },
  2: { name: 'Протокол 2', color: '#00E5A0', icon: '🟢' },
  3: { name: 'Протокол 3', color: '#FFB300', icon: '🟡' },
  0: { name: 'Неизвестно', color: '#FF5252', icon: '🔴' },
};

// Mode metadata
export const modeMeta: Record<string, { label: string; icon: string }> = {
  manual: { label: 'Ручной', icon: '✋' },
  auto: { label: 'Авто', icon: '⚡' },
  interval: { label: 'Интервал', icon: '⏱' },
};

// Status metadata
export const statusMeta: Record<string, { label: string; color: string }> = {
  saved: { label: 'Сохранено', color: '#00E5A0' },
  pending: { label: 'Ожидание', color: '#FFB300' },
  error: { label: 'Ошибка', color: '#FF5252' },
};

// Connection status metadata
export const connectionMeta: Record<string, { label: string; color: string; icon: string }> = {
  connected: { label: 'Подключено', color: '#00E5A0', icon: '●' },
  connecting: { label: 'Подключение...', color: '#FFB300', icon: '◌' },
  disconnected: { label: 'Нет подключения', color: '#FF5252', icon: '○' },
  error: { label: 'Ошибка', color: '#FF5252', icon: '⚠' },
};

// Status color helper
export const getStatusColor = (status: string, isDark: boolean): string => {
  const colors = isDark
    ? { success: '#00E5A0', warning: '#FFB300', error: '#FF5252', info: '#5C7CFA' }
    : { success: '#00C88A', warning: '#FF9800', error: '#EF4444', info: '#5C7CFA' };
  const statusMap: Record<string, string> = {
    saved: colors.success,
    pending: colors.warning,
    error: colors.error,
    normal: colors.info,
    warning: colors.warning,
    overload: colors.error,
  };
  return statusMap[status] || colors.info;
};
