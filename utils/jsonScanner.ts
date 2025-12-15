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

    // --- BRUTE FORCE MODE ---
    // Ignores strings/quotes entirely. Treats them as regular characters.
    // Only cares about matching brackets. Perfect for {\"a\":1} inside logs.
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

    // --- STANDARD & DIRTY MODES ---
    
    // Handle String State
    if (inString) {
      if (mode === 'STANDARD') {
         // Standard: Backslash escapes next char
         if (isEscaped) {
           isEscaped = false;
         } else if (char === '\\') {
           isEscaped = true;
         } else if (char === '"') {
           inString = false;
         }
      } else if (mode === 'DIRTY') {
         // Dirty: Backslash is ignored (treats \" as end of string if regex failed upstream, or just messy logs)
         if (char === '"') {
           inString = false;
         }
      }
      continue;
    }

    // Handle Non-String State
    if (char === '"') {
      inString = true;
      continue;
    }

    // Stack Logic (Only process structure if NOT in string)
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

/**
 * Main Scanner: Runs three passes to ensure even the dirtiest JSON is caught.
 */
export const scanForCandidates = (text: string): JsonCandidate[] => {
  // Pass 1: Standard JSON (Respects syntax)
  const standard = scanPass(text, 'STANDARD');
  
  // Pass 2: Dirty JSON (Looser quote rules)
  const dirty = scanPass(text, 'DIRTY');

  // Pass 3: Brute Force (Ignores quotes, just matches brackets)
  // This is the key for finding {"client":...} inside a string like params==>"..."
  const bruteForce = scanPass(text, 'BRUTE_FORCE');

  // Merge and deduplicate based on start/end
  const seen = new Set<string>();
  const merged: JsonCandidate[] = [];

  // Order matters: Standard first, then fallbacks
  [...standard, ...dirty, ...bruteForce].forEach(c => {
    const key = `${c.start}-${c.end}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(c);
    }
  });

  return merged;
};

/**
 * Attempts to parse a string as JSON.
 * Robustly handles double-escaped strings and raw log dumps.
 */
const attemptParse = (raw: string): { success: boolean; obj: any; isUnescaped: boolean; error?: any } => {
  // 1. Try Direct Parse
  try {
    const obj = JSON.parse(raw);
    // Handle case where API returns JSON stringified inside JSON
    if (typeof obj === 'string') {
      try {
         const innerObj = JSON.parse(obj);
         if (typeof innerObj === 'object' && innerObj !== null) {
            return { success: true, obj: innerObj, isUnescaped: true };
         }
      } catch (e) {
        // It was just a regular string
      }
    }
    if (typeof obj === 'object' && obj !== null) {
      return { success: true, obj, isUnescaped: false };
    }
  } catch (e) {
    // Continue
  }

  // 2. Try Unescaping (For Brute Force / Log format: {\"a\": 1})
  try {
    // Aggressive unescape: 
    // 1. Replace \" with "
    // 2. Replace \{ with { (common in some java `toString()`)
    // 3. Replace \} with }
    // 4. Replace \\ with \
    let unescaped = raw
      .replace(/\\"/g, '"')
      .replace(/\\{/g, '{')
      .replace(/\\}/g, '}')
      .replace(/\\\\/g, '\\');
      
    const obj = JSON.parse(unescaped);
    if (typeof obj === 'object' && obj !== null) {
        return { success: true, obj, isUnescaped: true };
    }
  } catch (e) {
     // Continue
  }

  return { success: false, obj: null, isUnescaped: false };
};

export const extractJsonAtPosition = (
  candidates: JsonCandidate[],
  cursorIndex: number
): ExtractionResult => {
  // Filter candidates containing the cursor
  const matches = candidates.filter(c => c.start <= cursorIndex && c.end >= cursorIndex);

  if (matches.length === 0) {
    return { success: false, error: "未检测到 JSON 结构" };
  }

  // Sort by length ascending (Smallest/Innermost first)
  // This ensures if we click on "client", we get the immediate object, not the root array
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

  // If we found structure candidates but none parsed correctly
  // We return the smallest raw candidate so the user can see what we tried
  const bestCandidate = matches[0];
  return {
    success: false,
    error: "结构无效 (JSON Parse Error) - 可能是截断或格式错误",
    candidateRaw: bestCandidate.raw
  };
};