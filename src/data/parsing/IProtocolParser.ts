import { ProtocolType, ParsedResult } from '../../domain/entities/Protocol';

export interface IProtocolParser {
  protocolType: ProtocolType;
  canParse(rawData: string): boolean;
  parse(rawData: string): ParsedResult;
}