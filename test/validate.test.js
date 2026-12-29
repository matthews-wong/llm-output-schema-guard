import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../src/validate.js';

const personSchema = {
  type: 'object',
  required: ['name', 'age'],
  properties: {
    name: { type: 'string', minLength: 1 },
    age:  { type: 'number', minimum: 0, maximum: 150 },
  },
  additionalProperties: false,
};

describe('validate — object schema', () => {
  it('passes a valid object', () => {
    const errors = validate({ name: 'Alice', age: 30 }, personSchema);
    assert.deepEqual(errors, []);
  });

  it('fails when required field is missing', () => {
    const errors = validate({ name: 'Alice' }, personSchema);
    assert.ok(errors.some((e) => e.includes('age')));
  });

  it('fails when both required fields are missing', () => {
    const errors = validate({}, personSchema);
    assert.ok(errors.some((e) => e.includes('name')));
    assert.ok(errors.some((e) => e.includes('age')));
  });

  it('fails on wrong type for name', () => {
    const errors = validate({ name: 123, age: 30 }, personSchema);
    assert.ok(errors.some((e) => e.includes('name')));
  });

  it('fails on minLength violation', () => {
    const errors = validate({ name: '', age: 30 }, personSchema);
    assert.ok(errors.some((e) => e.includes('minLength')));
  });

  it('fails on minimum violation for age', () => {
    const errors = validate({ name: 'Bob', age: -1 }, personSchema);
    assert.ok(errors.some((e) => e.includes('minimum')));
  });

  it('fails on maximum violation for age', () => {
    const errors = validate({ name: 'Bob', age: 200 }, personSchema);
    assert.ok(errors.some((e) => e.includes('maximum')));
  });

  it('fails on additionalProperties', () => {
    const errors = validate({ name: 'Bob', age: 25, extra: true }, personSchema);
    assert.ok(errors.some((e) => e.includes('extra')));
  });
});

describe('validate — array schema', () => {
  const arraySchema = {
    type: 'array',
    minItems: 1,
    items: { type: 'string' },
  };

  it('passes a valid string array', () => {
    assert.deepEqual(validate(['a', 'b'], arraySchema), []);
  });

  it('fails on minItems', () => {
    const errors = validate([], arraySchema);
    assert.ok(errors.some((e) => e.includes('minItems')));
  });

  it('fails when array item has wrong type', () => {
    const errors = validate(['ok', 42], arraySchema);
    assert.ok(errors.some((e) => e.includes('[1]')));
  });
});

describe('validate — enum', () => {
  const schema = { enum: ['red', 'green', 'blue'] };

  it('passes a valid enum value', () => {
    assert.deepEqual(validate('red', schema), []);
  });

  it('fails for a value not in enum', () => {
    const errors = validate('yellow', schema);
    assert.ok(errors.some((e) => e.includes('enum')));
  });
});

describe('validate — nested object', () => {
  const schema = {
    type: 'object',
    required: ['items', 'total'],
    properties: {
      items: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
          additionalProperties: false,
        },
      },
      total: { type: 'integer', minimum: 0 },
    },
    additionalProperties: false,
  };

  it('passes a valid nested object', () => {
    const data = { items: [{ id: 'a' }], total: 1 };
    assert.deepEqual(validate(data, schema), []);
  });

  it('fails when nested required field missing', () => {
    const data = { items: [{}], total: 1 };
    const errors = validate(data, schema);
    assert.ok(errors.some((e) => e.includes('id')));
  });

  it('fails on non-integer total', () => {
    const data = { items: [{ id: 'x' }], total: 1.5 };
    const errors = validate(data, schema);
    assert.ok(errors.some((e) => e.includes('total')));
  });
});

describe('validate — nullable', () => {
  const schema = { type: 'string', nullable: true };

  it('passes null when nullable is true', () => {
    assert.deepEqual(validate(null, schema), []);
  });

  it('passes a string normally', () => {
    assert.deepEqual(validate('hello', schema), []);
  });

  it('fails non-null with wrong type', () => {
    const errors = validate(42, schema);
    assert.ok(errors.length > 0);
  });
});

describe('validate — string pattern', () => {
  const schema = { type: 'string', pattern: '^[a-z]+$' };

  it('passes matching string', () => {
    assert.deepEqual(validate('abc', schema), []);
  });

  it('fails non-matching string', () => {
    const errors = validate('ABC', schema);
    assert.ok(errors.some((e) => e.includes('pattern')));
  });
});
