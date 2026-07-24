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