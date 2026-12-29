/**
 * SchemaGuard: the main pipeline — repair → detect → validate.
 *
 * Every outcome is one of:
 *   ok        — parsed clean, schema-valid
 *   repaired  — parsed after repair, schema-valid
 *   refusal   — model declined to answer
 *   truncated — response cut off before JSON was complete
 *   invalid   — parsed successfully but failed schema validation
 *   unparseable — could not extract any JSON after all repair strategies
 */

import { extractJson } from './repair.js';
import { isRefusal, isTruncated } from './detect.js';
import { validate } from './validate.js';

/** @typedef {'ok'|'repaired'|'refusal'|'truncated'|'invalid'|'unparseable'} GuardStatus */

/**
 * @typedef {Object} GuardResult
 * @property {GuardStatus} status
 * @property {unknown} [data]           — present on ok/repaired/invalid
 * @property {string[]} [repairs]       — applied repair names (ok=[])
 * @property {string[]} [errors]        — schema errors (invalid only)
 * @property {string} [raw]             — original model response
 * @property {{ input: number; output: number }} [usage]
 */

export class SchemaGuard {
  /**
   * @param {{
   *   provider: { complete(req: { prompt: string; maxTokens?: number }): Promise<{ content: string; usage?: object }> };
   *   schema: object;
   *   maxTokens?: number;
   * }} options
   */
  constructor({ provider, schema, maxTokens = 1024 }) {
    if (!provider || typeof provider.complete !== 'function') {
      throw new Error('provider must implement complete(request)');
    }
    if (!schema || typeof schema !== 'object') {
      throw new Error('schema must be a non-null object');
    }
    this._provider = provider;
    this._schema = schema;
    this._maxTokens = maxTokens;
  }

  /**
   * Run the full guard pipeline for a prompt.
   * @param {string} prompt
   * @returns {Promise<GuardResult>}
   */
  async run(prompt) {
    const response = await this._provider.complete({
      prompt,
      maxTokens: this._maxTokens,
    });

    const raw = response.content;
    const usage = response.usage;

    // Step 1: detect refusal before any parsing attempt.
    if (isRefusal(raw)) {
      return { status: 'refusal', raw, usage };
    }

    // Step 2: detect truncation (structural incompleteness).
    if (isTruncated(raw.trim())) {
      return { status: 'truncated', raw, usage };
    }

    // Step 3: attempt extraction/repair.
    const extracted = extractJson(raw);
    if (!extracted) {
      return { status: 'unparseable', raw, usage };
    }

    const data = JSON.parse(extracted.text);
    const repairs = extracted.repairs;

    // Step 4: validate against schema.
    const errors = validate(data, this._schema);
    if (errors.length > 0) {
      return { status: 'invalid', data, repairs, errors, raw, usage };
    }

    const status = repairs.length === 0 ? 'ok' : 'repaired';
    return { status, data, repairs, raw, usage };
  }
}
