import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractJson } from '../src/repair.js';

describe('extractJson', () => {
  it('returns empty repairs for clean JSON object', () => {
    const result = extractJson('{"a":1}');
    assert.deepEqual(result, { text: '{"a":1}', repairs: [] });
  });

  it('returns empty repairs for clean JSON array', () => {
    const result = extractJson('[1,2,3]');
    assert.deepEqual(result, { text: '[1,2,3]', repairs: [] });
  });

  it('strips a ```json code fence', () => {
    const raw = '```json\n{"a":1}\n```';
    const result = extractJson(raw);
    assert.ok(result);
    assert.deepEqual(result.repairs, ['stripped_fence']);
    assert.equal(result.text, '{"a":1}');
  });

  it('strips a plain ``` code fence', () => {
    const raw = '```\n{"x":"y"}\n```';
    const result = extractJson(raw);
    assert.ok(result);
    assert.deepEqual(result.repairs, ['stripped_fence']);
  });

  it('strips an inline backtick fence', () => {
    const raw = '`{"z":true}`';
    const result = extractJson(raw);
    assert.ok(result);
    assert.deepEqual(result.repairs, ['stripped_inline_fence']);
  });

  it('extracts first JSON object from prose', () => {
    const raw = 'Here is the result: {"name":"Alice","age":30} as requested.';
    const result = extractJson(raw);
    assert.ok(result);
    assert.deepEqual(result.repairs, ['extracted_object']);
    assert.deepEqual(JSON.parse(result.text), { name: 'Alice', age: 30 });
  });

  it('extracts JSON array from prose', () => {
    const raw = 'The items are [1,2,3] from the list.';
    const result = extractJson(raw);
    assert.ok(result);
    assert.deepEqual(result.repairs, ['extracted_array']);
    assert.deepEqual(JSON.parse(result.text), [1, 2, 3]);
  });

  it('extracts JSON from preamble text with colon', () => {
    const raw = 'Result: {"ok":true}';
    const result = extractJson(raw);
    assert.ok(result);
    // object extraction fires before colon stripping; both are valid repair paths
    assert.ok(result.repairs.length > 0);
    assert.deepEqual(JSON.parse(result.text), { ok: true });
  });

  it('handles nested objects correctly', () => {
    const raw = '```json\n{"a":{"b":{"c":1}}}\n```';
    const result = extractJson(raw);
    assert.ok(result);
    assert.deepEqual(JSON.parse(result.text), { a: { b: { c: 1 } } });
  });

  it('handles strings with braces inside JSON', () => {
    const raw = '{"key":"value with { brace }"}';
    const result = extractJson(raw);
    assert.ok(result);
    assert.deepEqual(result.repairs, []);
    assert.deepEqual(JSON.parse(result.text), { key: 'value with { brace }' });
  });

  it('returns null for unparseable prose with no JSON', () => {
    const raw = 'I cannot help with that request.';
    const result = extractJson(raw);
    assert.equal(result, null);
  });

  it('returns null for empty string', () => {
    const result = extractJson('');
    assert.equal(result, null);
  });

  it('extracts object when surrounded by preamble text and colon', () => {
    const raw = 'Here is the extracted JSON: {"name":"Bob"}. Let me know if you need more.';
    const result = extractJson(raw);
    assert.ok(result);
    assert.deepEqual(JSON.parse(result.text), { name: 'Bob' });
  });

  it('handles whitespace around fenced JSON', () => {
    const raw = '\n```json\n  {"x":1}  \n```\n';
    const result = extractJson(raw);
    assert.ok(result);
    assert.deepEqual(result.repairs, ['stripped_fence']);
  });
});
