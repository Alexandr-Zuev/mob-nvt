import { IProtocolParser } from './IProtocolParser';
import { Protocol1Parser } from './Protocol1Parser';
import { Protocol2Parser } from './Protocol2Parser';
import { Protocol3Parser } from './Protocol3Parser';
import { ProtocolType, ParsedResult } from '../../domain/entities/Protocol';

export class ProtocolParser {
  private parsers: IProtocolParser[] = [];

  constructor() {
    this.registerParser(new Protocol1Parser());
    this.registerParser(new Protocol2Parser());
    this.registerParser(new Protocol3Parser());
  }

  registerParser(parser: IProtocolParser): void {
    this.parsers.push(parser);
  }

  detectProtocol(rawData: string): ProtocolType {
    const trimmed = rawData.trim();

    if (/^ww\s?\d/.test(trimmed)) return ProtocolType.PROTOCOL_1;
    if (/^ST,?\s?GS,/i.test(trimmed)) return ProtocolType.PROTOCOL_2;
    if (/^wn\d/.test(trimmed)) return ProtocolType.PROTOCOL_3;

    return ProtocolType.UNKNOWN;
  }

  parse(rawData: string): ParsedResult {
    const trimmed = rawData.trim();

    if (!trimmed) {
      return { success: false, error: 'EMPTY_DATA', rawData: trimmed };
    }

    const protocol = this.detectProtocol(trimmed);

    if (protocol === ProtocolType.UNKNOWN) {
      return { success: false, error: 'UNKNOWN_PROTOCOL', rawData: trimmed };
    }

    const parser = this.parsers.find((p) => p.protocolType === protocol);
    if (!parser) {
      return { success: false, error: 'PARSER_NOT_FOUND', rawData: trimmed };
    }

    const result = parser.parse(trimmed);

    if (result.success && result.weight !== undefined) {
      if (result.weight > 5000) {
        return { success: false, error: 'WEIGHT_EXCEEDS_LIMIT', rawData: trimmed };
      }
    }

    return result;
  }

  getParser(type: ProtocolType): IProtocolParser | undefined {
    return this.parsers.find((p) => p.protocolType === type);
  }
}