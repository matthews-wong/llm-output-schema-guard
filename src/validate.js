/**
 * Lightweight JSON Schema validator covering the subset needed for LLM output guards:
 *   type, required, properties, additionalProperties, items, enum, minimum, maximum,
 *   minLength, maxLength, pattern, nullable.
 *
 * Returns an array of error strings. An empty array means the data is valid.
 *
 * @param {unknown} data
 * @param {object} schema
 * @param {string} [path]
 * @returns {string[]}
 */
export function validate(data, schema, path = '') {
  const errors = [];
  const loc = path || 'root';

  // nullable — treat null as passing type checks
  if (data === null && schema.nullable) return [];

  // type
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => matchesType(data, t))) {
      errors.push(`${loc}: expected type ${types.join('|')}, got ${jsType(data)}`);
      return errors; // no point checking deeper if type is wrong
    }
  }

  // enum
  if (schema.enum !== undefined) {
    const stringified = JSON.stringify(data);
    if (!schema.enum.some((v) => JSON.stringify(v) === stringified)) {
      errors.push(`${loc}: value not in enum [${schema.enum.map((v) => JSON.stringify(v)).join(', ')}]`);
    }
  }

  // string constraints
  if (typeof data === 'string') {
    if (schema.minLength !== undefined && data.length < schema.minLength) {
      errors.push(`${loc}: string length ${data.length} < minLength ${schema.minLength}`);
    }
    if (schema.maxLength !== undefined && data.length > schema.maxLength) {
      errors.push(`${loc}: string length ${data.length} > maxLength ${schema.maxLength}`);
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(data)) {
      errors.push(`${loc}: string does not match pattern /${schema.pattern}/`);
    }
  }

  // number constraints
  if (typeof data === 'number') {
    if (schema.minimum !== undefined && data < schema.minimum) {
      errors.push(`${loc}: ${data} < minimum ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && data > schema.maximum) {
      errors.push(`${loc}: ${data} > maximum ${schema.maximum}`);
    }
  }

  // object
  if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
    const required = schema.required ?? [];
    for (const key of required) {
      if (!(key in data)) {
        errors.push(`${loc}: missing required property "${key}"`);
      }
    }

    const properties = schema.properties ?? {};
    for (const [key, subSchema] of Object.entries(properties)) {
      if (key in data) {
        errors.push(...validate(data[key], subSchema, `${loc}.${key}`));
      }
    }

    if (schema.additionalProperties === false) {
      const allowed = new Set(Object.keys(properties));
      for (const key of Object.keys(data)) {
        if (!allowed.has(key)) {
          errors.push(`${loc}: additional property "${key}" is not allowed`);
        }
      }
    } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
      const allowed = new Set(Object.keys(properties));
      for (const [key, value] of Object.entries(data)) {
        if (!allowed.has(key)) {
          errors.push(...validate(value, schema.additionalProperties, `${loc}.${key}`));
        }
      }
    }
  }

  // array
  if (Array.isArray(data)) {
    if (schema.items) {
      data.forEach((item, i) => {
        errors.push(...validate(item, schema.items, `${loc}[${i}]`));
      });
    }
    if (schema.minItems !== undefined && data.length < schema.minItems) {
      errors.push(`${loc}: array length ${data.length} < minItems ${schema.minItems}`);
    }
    if (schema.maxItems !== undefined && data.length > schema.maxItems) {
      errors.push(`${loc}: array length ${data.length} > maxItems ${schema.maxItems}`);
    }
  }

  return errors;
}

function matchesType(value, type) {
  if (type === 'null') return value === null;
  if (type === 'array') return Array.isArray(value);
  if (type === 'object') return typeof value === 'object' && value !== null && !Array.isArray(value);
  if (type === 'integer') return typeof value === 'number' && Number.isInteger(value);
  return typeof value === type;
}

function jsType(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}
