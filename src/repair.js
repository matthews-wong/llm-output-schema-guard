/**
 * Repair strategies for extracting valid JSON from messy LLM output.
 * Each strategy returns { text, repairs } where repairs is a list of
 * applied transformation names. Strategies are tried in order and the
 * first successful parse wins.
 */

const FENCE_RE = /^```(?:json)?\s*\n([\s\S]*?)\n```\s*$/m;
const INLINE_FENCE_RE = /`{1,3}(?:json)?\s*([\s\S]*?)`{1,3}/;
const OBJECT_RE = /\{[\s\S]*\}/;
const ARRAY_RE = /\[[\s\S]*\]/;

/**
 * @param {string} raw
 * @returns {{ text: string; repairs: string[] } | null}
 */
export function extractJson(raw) {
  const text = raw.trim();

  // 1. Already valid JSON — no repair needed.
  if (tryParse(text)) return { text, repairs: [] };

  // 2. Strip Markdown code fence (``` or ```json).
  const fenceMatch = text.match(FENCE_RE);
  if (fenceMatch) {
    const inner = fenceMatch[1].trim();
    if (tryParse(inner)) return { text: inner, repairs: ['stripped_fence'] };
  }

  // 3. Strip inline backtick fence.
  const inlineMatch = text.match(INLINE_FENCE_RE);
  if (inlineMatch) {
    const inner = inlineMatch[1].trim();
    if (tryParse(inner)) return { text: inner, repairs: ['stripped_inline_fence'] };
  }

  // 4. Extract first JSON object from prose.
  const objectText = greedyExtract(text, OBJECT_RE);
  if (objectText && tryParse(objectText)) {
    return { text: objectText, repairs: ['extracted_object'] };
  }

  // 5. Extract first JSON array from prose.
  const arrayText = greedyExtract(text, ARRAY_RE);
  if (arrayText && tryParse(arrayText)) {
    return { text: arrayText, repairs: ['extracted_array'] };
  }

  // 6. Strip common preamble ("Here is the JSON: {...}").
  const colonIdx = text.indexOf(':');
  if (colonIdx !== -1) {
    const afterColon = text.slice(colonIdx + 1).trim();
    if (tryParse(afterColon)) return { text: afterColon, repairs: ['stripped_preamble'] };

    const objAfter = greedyExtract(afterColon, OBJECT_RE);
    if (objAfter && tryParse(objAfter)) {
      return { text: objAfter, repairs: ['stripped_preamble', 'extracted_object'] };
    }
  }

  return null;
}

/** Attempt JSON.parse without throwing. */
function tryParse(text) {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Find the outermost balanced { } or [ ] in a string using the supplied
 * regex to locate the opening character, then walk to find the matching close.
 */
function greedyExtract(text, re) {
  const match = re.exec(text);
  if (!match) return null;

  const open = match[0][0];
  const close = open === '{' ? '}' : ']';
  const start = match.index;
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (escape) { escape = false; continue; }
    if (ch === '\\' && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === open) depth++;
    if (ch === close) {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}
