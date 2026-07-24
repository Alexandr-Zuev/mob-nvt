import { IProtocolParser } from './IProtocolParser';
import { ProtocolType, ParsedResult } from '../../domain/entities/Protocol';

export class Protocol1Parser implements IProtocolParser {
  readonly protocolType = ProtocolType.PROTOCOL_1;

  private readonly PATTERN = /^ww\s?(\d+\.?\d*)\s?kg$/i;

  canParse(rawData: string): boolean {
    return this.PATTERN.test(rawData.trim());
  }

  parse(rawData: string): ParsedResult {
    const trimmed = rawData.trim();

    if (!this.canParse(trimmed)) {
      return { success: false, error: 'PROTOCOL_1_MISMATCH', rawData: trimmed };
    }

    try {
      const match = trimmed.match(this.PATTERN);
      if (!match || !match[1]) {
        return { success: false, error: 'PROTOCOL_1_NO_MATCH', rawData: trimmed };
      }

      const weight = parseFloat(match[1]);

      if (isNaN(weight) || weight < 0) {
        return { success: false, error: 'INVALID_WEIGHT', rawData: trimmed };
      }

      return {
        success: true,
        weight: Math.round(weight * 100) / 100,
        protocol: ProtocolType.PROTOCOL_1,
        rawData: trimmed,
      };
    } catch (err) {
      return { success: false, error: `PARSE_ERROR: ${err}`, rawData: trimmed };
    }
  }
}