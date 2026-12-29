import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isRefusal, isTruncated } from '../src/detect.js';

describe('isRefusal', () => {
  // positive cases — should be detected as refusals
  const refusals = [
    "I'm sorry, I cannot provide that information.",
    "I am unable to help with this request.",
    "I can't provide personal data.",
    "As an AI, I cannot access external systems.",
    "I apologize, but that is outside my capabilities.",
    "I must decline this request.",
    "That's not something I can do.",
    "I am not permitted to generate that content.",
    "I can't assist with that.",
    "I'm not able to do that.",
  ];

  for (const text of refusals) {
    it(`detects refusal: "${text.slice(0, 50)}"`, () => {
      assert.equal(isRefusal(text), true);
    });
  }

  // negative cases — should NOT be detected as refusals
  const nonRefusals = [
    '{"name":"Alice","age":30}',
    '[1, 2, 3]',
    'The result is 42.',
    'Here is the extracted JSON: {"ok":true}',
    '```json\n{"x":1}\n```',
    // JSON that happens to contain the word "cannot"
    '{"message":"the system cannot connect"}',
  ];

  for (const text of nonRefusals) {
    it(`does not flag non-refusal: "${text.slice(0, 50)}"`, () => {
      assert.equal(isRefusal(text), false);
    });
  }
});

describe('isTruncated', () => {
  // positive — should be detected as truncated
  const truncated = [
    '{"name":"Alice","hobbies":["reading","cycl',
    '{"a":1,"b":',
    '[{"id":1},{"id":2',
    '{"data":[1,2,3,',
    '{"key":"value",',
  ];

  for (const text of truncated) {
    it(`detects truncation: "${text.slice(0, 50)}"`, () => {
      assert.equal(isTruncated(text), true);
    });
  }

  // negative — complete, valid JSON
  const complete = [
    '{"name":"Alice","age":30}',
    '[1,2,3]',
    '{"nested":{"a":1}}',
    '[]',
    '{}',
    // not JSON at all — truncation detection should not apply
    'I cannot help.',
    'plain text',
  ];

  for (const text of complete) {
    it(`does not flag complete text: "${text.slice(0, 50)}"`, () => {
      assert.equal(isTruncated(text), false);
    });
  }
});
