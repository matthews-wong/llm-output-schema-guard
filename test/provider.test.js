import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FakeProvider, estimateTokens } from '../src/provider.js';

describe('FakeProvider', () => {
  it('throws when constructed with no responses', () => {
    assert.throws(() => new FakeProvider([]), /at least one/);
    assert.throws(() => new FakeProvider(), /at least one/);
  });

  it('returns the first response on first call', async () => {
    const p = new FakeProvider(['{"a":1}', '{"b":2}']);
    const r = await p.complete({ prompt: 'hello' });
    assert.equal(r.content, '{"a":1}');
  });

  it('advances through the response list in order', async () => {
    const p = new FakeProvider(['first', 'second', 'third']);
    await p.complete({ prompt: 'q1' });
    const r2 = await p.complete({ prompt: 'q2' });
    assert.equal(r2.content, 'second');
  });

  it('wraps around when exhausted', async () => {
    const p = new FakeProvider(['only']);
    await p.complete({ prompt: 'q1' });
    const r2 = await p.complete({ prompt: 'q2' });
    assert.equal(r2.content, 'only');
  });

  it('records every call in .calls', async () => {
    const p = new FakeProvider(['x']);
    await p.complete({ prompt: 'alpha' });
    await p.complete({ prompt: 'beta' });
    assert.equal(p.calls.length, 2);
    assert.equal(p.calls[0].prompt, 'alpha');
    assert.equal(p.calls[1].prompt, 'beta');
  });

  it('includes usage with input and output token counts', async () => {
    const p = new FakeProvider(['{"x":1}']);
    const r = await p.complete({ prompt: 'prompt text here' });
    assert.ok(typeof r.usage.input === 'number' && r.usage.input > 0);
    assert.ok(typeof r.usage.output === 'number' && r.usage.output > 0);
  });
});

describe('estimateTokens', () => {
  it('returns at least 1 for empty string', () => {
    assert.equal(estimateTokens(''), 1);
  });

  it('estimates ~4 chars per token', () => {
    // 20 chars → ceil(20/4) = 5
    assert.equal(estimateTokens('a'.repeat(20)), 5);
  });

  it('rounds up for partial tokens', () => {
    // 5 chars → ceil(5/4) = 2
    assert.equal(estimateTokens('hello'), 2);
  });
});
