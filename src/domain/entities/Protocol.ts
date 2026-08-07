export enum ProtocolType {
  UNKNOWN = 0,
  PROTOCOL_1 = 1,
  PROTOCOL_2 = 2,
  PROTOCOL_3 = 3,
}

export interface ParsedResult {
  success: boolean;
  weight?: number;
  protocol?: ProtocolType;
  error?: string;
  rawData: string;
}

// Protocol metadata for display and configuration
export interface ProtocolMeta {
  type: ProtocolType;
  name: string;
  description: string;
  example: string;
  pattern: string;
  enabled: boolean;
}

export const PROTOCOL_META: Record<ProtocolType, ProtocolMeta> = {
  [ProtocolType.UNKNOWN]: {
    type: ProtocolType.UNKNOWN,
    name: 'Unknown',
    description: 'Неизвестный протокол',
    example: 'N/A',
    pattern: 'N/A',
    enabled: false,
  },
  [ProtocolType.PROTOCOL_1]: {
    type: ProtocolType.PROTOCOL_1,
    name: 'Protocol 1',
    description: 'Формат: "ww <вес> kg" (например, весы Aranet/ESP32)',
    example: 'ww 100.5 kg',
    pattern: '/^ww\\s?(\\d+\\.?\\d*)\\s?kg$/i',
    enabled: true,
  },
  [ProtocolType.PROTOCOL_2]: {
    type: ProtocolType.PROTOCOL_2,
    name: 'Protocol 2',
    description: 'Формат: "ST, GS, <знак><вес> kg" (промышленные весы)',
    example: 'ST, GS, 150 kg',
    pattern: '/^ST,?\\s?GS,?\\s?([+-]?)(\\d+)\\s?kg$/i',
    enabled: true,
  },
  [ProtocolType.PROTOCOL_3]: {
    type: ProtocolType.PROTOCOL_3,
    name: 'Protocol 3',
    description: 'Формат: "wn<вес>kg" (компактный формат)',
    example: 'wn100.5kg',
    pattern: '/^wn(\\d+\\.?\\d*)kg$/i',
    enabled: true,
  },
};

export function getProtocolMeta(type: ProtocolType): ProtocolMeta {
  return PROTOCOL_META[type] || PROTOCOL_META[ProtocolType.UNKNOWN];
}

export function getEnabledProtocols(): ProtocolMeta[] {
  return Object.values(PROTOCOL_META).filter((p) => p.enabled);
}
