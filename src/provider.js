/**
 * Provider seam and FakeProvider for offline testing.
 *
 * A real provider adapter may implement the same interface against an actual
 * model API, but nothing in this library requires one to run or test.
 */

/**
 * @typedef {Object} ProviderRequest
 * @property {string} prompt
 * @property {number} [maxTokens]
 */

/**
 * @typedef {Object} ProviderResponse
 * @property {string} content
 * @property {{ input: number; output: number }} [usage]
 */

/**
 * @interface Provider
 * complete(request: ProviderRequest): Promise<ProviderResponse>
 */

/**
 * Deterministic fake provider that returns pre-recorded responses in order.
 * When the response list is exhausted it wraps around.
 */
export class FakeProvider {
  /** @param {string[]} responses */
  constructor(responses) {
    if (!responses || responses.length === 0) {
      throw new Error('FakeProvider requires at least one response');
    }
    this._responses = responses;
    this._index = 0;
    this.calls = [];
  }

  /** @param {ProviderRequest} request @returns {Promise<ProviderResponse>} */
  async complete(request) {
    this.calls.push(request);
    const content = this._responses[this._index % this._responses.length];
    this._index++;
    return {
      content,
      usage: {
        input: estimateTokens(request.prompt),
        output: estimateTokens(content),
      },
    };
  }
}

/**
 * Rough token estimate: ~4 chars per token, minimum 1.
 * @param {string} text
 * @returns {number}
 */
export function estimateTokens(text) {
  return Math.max(1, Math.ceil(text.length / 4));
}
