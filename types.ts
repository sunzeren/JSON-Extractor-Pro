export interface JsonCandidate {
  start: number;
  end: number; // exclusive
  raw: string;
}

export interface ExtractedJson {
  object: any;
  raw: string;
  formatted: string;
  compact: string; // Added compact string
  startIndex: number;
  endIndex: number;
  isUnescaped: boolean;
  parseError?: string;
}

export interface ExtractionResult {
  success: boolean;
  data?: ExtractedJson;
  error?: string;
  candidateRaw?: string;
}

export enum ViewMode {
  FORMATTED = 'FORMATTED',
  COMPACT = 'COMPACT',
  RAW = 'RAW',
}