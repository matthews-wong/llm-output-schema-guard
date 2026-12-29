/**
 * Detects two classes of non-data responses before attempting schema validation:
 *   - Refusals: the model declined to answer
 *   - Truncation: the response is cut off mid-JSON
 */

const REFUSAL_PATTERNS = [
  /\bi(?:'m| am) (?:sorry|unable|not able)\b/i,
  /\bi cannot\b/i,
  /\bi (?:can't|cant) (?:provide|help|assist|do|answer|generate)\b/i,
  /\bas an ai\b/i,
  /\bi (?:apologize|apologise)\b/i,
  /\bthat(?:'s| is) (?:not something i|beyond my|outside my)\b/i,
  /\bi(?:'m| am) not (?:able|allowed|permitted|designed)\b/i,
  /\bi (?:must|need to) (?:decline|refuse)\b/i,
];

/**
 * Returns true if the text looks like a refusal phrase, not structured data.
 * @param {string} text
 * @returns {boolean}
 */
export function isRefusal(text) {
  const trimmed = text.trim();
  // Skip detection if it looks like it starts with JSON — refusals are prose.
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return false;
  return REFUSAL_PATTERNS.some((re) => re.test(trimmed));
}

/**
 * Returns true if the text appears to be JSON truncated before it was complete.
 * Heuristics:
 *   - Braces/brackets are unbalanced
 *   - Ends in a dangling comma (after whitespace)
 *   - Ends in an open string (odd number of unescaped quotes after the last colon)
 * @param {string} text
 * @returns {boolean}
 */
export function isTruncated(text) {
  const trimmed = text.trim();
  if (!trimmed) return false;

  const first = trimmed[0];
  if (first !== '{' && first !== '[') return false;

  // Count brace/bracket balance.
  let braces = 0;
  let brackets = 0;
  let inString = false;
  let escape = false;

  for (const ch of trimmed) {
    if (escape) { escape = false; continue; }
    if (ch === '\\' && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{') braces++;
    if (ch === '}') braces--;
    if (ch === '[') brackets++;
    if (ch === ']') brackets--;
  }

  if (braces > 0 || brackets > 0) return true;

  // Dangling comma at end of otherwise-balanced text.
  if (/,\s*$/.test(trimmed)) return true;

  return false;
}
