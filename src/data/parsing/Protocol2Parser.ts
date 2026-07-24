import { IProtocolParser } from './IProtocolParser';
import { ProtocolType, ParsedResult } from '../../domain/entities/Protocol';

export class Protocol2Parser implements IProtocolParser {
  readonly protocolType = ProtocolType.PROTOCOL_2;

  private readonly PATTERN = /^ST,?\s?GS,?\s?([+-]?)(\d+)\s?kg$/i;

  canParse(rawData: string): boolean {
    return /^ST,?\s?GS,/i.test(rawData.trim());
  }

  parse(rawData: string): ParsedResult {
    const trimmed = rawData.trim();

    if (!this.canParse(trimmed)) {
      return { success: false, error: 'PROTOCOL_2_MISMATCH', rawData: trimmed };
    }

    try {
      const match = trimmed.match(this.PATTERN);
      if (!match || !match[2]) {
        return { success: false, error: 'PROTOCOL_2_NO_MATCH', rawData: trimmed };
      }

      const sign = match[1] === '-' ? -1 : 1;
      const value = parseInt(match[2], 10);
      const weight = sign * value;

      if (isNaN(weight)) {
        return { success: false, error: 'INVALID_WEIGHT', rawData: trimmed };
      }

      if (weight < 0) {
        return {
          success: false,
          error: 'NEGATIVE_WEIGHT',
          rawData: trimmed,
        };
      }

      return {
        success: true,
        weight: Math.round(weight * 100) / 100,
        protocol: ProtocolType.PROTOCOL_2,
        rawData: trimmed,
      };
    } catch (err) {
      return { success: false, error: `PARSE_ERROR: ${err}`, rawData: trimmed };
    }
  }
}