import { JsonCandidate, ExtractedJson, ExtractionResult } from '../types';

type ScanMode = 'STANDARD' | 'DIRTY' | 'BRUTE_FORCE';

/**
 * Scans text with specific behavior regarding quotes and backslashes.
 */
const scanPass = (text: string, mode: ScanMode): JsonCandidate[] => {
  const candidates: JsonCandidate[] = [];
  const stack: { char: string; index: number }[] = [];
  
  let inString = false;
  let isEscaped = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (mode === 'BRUTE_FORCE') {
      if (char === '{' || char === '[') {
        stack.push({ char, index: i });
      } else if (char === '}' || char === ']') {
        if (stack.length === 0) continue;
        const last = stack[stack.length - 1];
        if ((last.char === '{' && char === '}') || (last.char === '[' && char === ']')) {
          stack.pop();
          candidates.push({
            start: last.index,
            end: i + 1,
            raw: text.substring(last.index, i + 1),
          });
        }
      }
      continue;
    }

    if (inString) {
      if (mode === 'STANDARD') {
         if (isEscaped) {
           isEscaped = false;
         } else if (char === '\\') {
           isEscaped = true;
         } else if (char === '"') {
           inString = false;
         }
      } else if (mode === 'DIRTY') {
         if (char === '"') {
           inString = false;
         }
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === '{' || char === '[') {
      stack.push({ char, index: i });
    } else if (char === '}' || char === ']') {
      if (stack.length === 0) continue; 
      const last = stack[stack.length - 1];
      const isMatch = (last.char === '{' && char === '}') || (last.char === '[' && char === ']');
      if (isMatch) {
        stack.pop();
        candidates.push({
          start: last.index,
          end: i + 1,
          raw: text.substring(last.index, i + 1),
        });
      }
    }
  }
  return candidates;
}

export const scanForCandidates = (text: string): JsonCandidate[] => {
  const standard = scanPass(text, 'STANDARD');
  const dirty = scanPass(text, 'DIRTY');
  const bruteForce = scanPass(text, 'BRUTE_FORCE');

  const seen = new Set<string>();
  const merged: JsonCandidate[] = [];

  [...standard, ...dirty, ...bruteForce].forEach(c => {
    const key = `${c.start}-${c.end}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(c);
    }
  });

  return merged;
};

const attemptParse = (raw: string): { success: boolean; obj: any; isUnescaped: boolean; error?: any } => {
  // 1. Direct Parse
  try {
    const obj = JSON.parse(raw);
    if (typeof obj === 'string') {
      try {
         const innerObj = JSON.parse(obj);
         if (typeof innerObj === 'object' && innerObj !== null) {
            return { success: true, obj: innerObj, isUnescaped: true };
         }
      } catch (e) {}
    }
    if (typeof obj === 'object' && obj !== null) {
      return { success: true, obj, isUnescaped: false };
    }
  } catch (e) {}

  // 2. Progressive Unescaping
  try {
    // Stage 1: Basic backslash escape
    let unescaped = raw
      .replace(/\\"/g, '"')
      .replace(/\\{/g, '{')
      .replace(/\\}/g, '}')
      .replace(/\\\\/g, '\\');
    
    try {
      const obj = JSON.parse(unescaped);
      if (typeof obj === 'object' && obj !== null) return { success: true, obj, isUnescaped: true };
    } catch (e) {
      // Stage 2: Handle case where it's wrapped in square brackets inside a log [\"...\"]
      if (unescaped.startsWith('[') && unescaped.endsWith(']')) {
         // Some logs dump list contents directly
      }
    }
  } catch (e) {}

  return { success: false, obj: null, isUnescaped: false };
};

export const extractJsonAtPosition = (
  candidates: JsonCandidate[],
  cursorIndex: number
): ExtractionResult => {
  const matches = candidates.filter(c => c.start <= cursorIndex && c.end >= cursorIndex);
  if (matches.length === 0) return { success: false, error: "未检测到 JSON 结构" };

  // Sort by length ascending (Innermost first)
  matches.sort((a, b) => (a.end - a.start) - (b.end - b.start));

  for (const match of matches) {
    const parseResult = attemptParse(match.raw);
    if (parseResult.success) {
      return {
        success: true,
        data: {
          object: parseResult.obj,
          raw: match.raw,
          formatted: JSON.stringify(parseResult.obj, null, 2),
          compact: JSON.stringify(parseResult.obj),
          startIndex: match.start,
          endIndex: match.end,
          isUnescaped: parseResult.isUnescaped
        }
      };
    }
  }

  const bestCandidate = matches[0];
  return {
    success: false,
    error: "结构无效 (JSON Parse Error) - 可能是截断、格式错误或非标准 JSON",
    candidateRaw: bestCandidate.raw
  };
};