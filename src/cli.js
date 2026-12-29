#!/usr/bin/env node
/**
 * cli.js — validate a recorded LLM response against a JSON Schema.
 *
 * Usage:
 *   node src/cli.js --schema <path> --input <path>
 *   node src/cli.js --schema <path>          # reads response from stdin
 *   echo '{"name":"Bob"}' | node src/cli.js --schema fixtures/schemas/person.json
 */

import { readFileSync } from 'node:fs';
import { isRefusal, isTruncated } from './detect.js';
import { extractJson } from './repair.js';
import { validate } from './validate.js';

function usage() {
  console.error('Usage: node src/cli.js --schema <schema.json> [--input <response.txt>]');
  process.exit(1);
}

function readStdin() {
  return readFileSync('/dev/stdin', 'utf8');
}

const args = process.argv.slice(2);
let schemaPath = null;
let inputPath = null;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--schema') schemaPath = args[++i];
  else if (args[i] === '--input') inputPath = args[++i];
  else usage();
}

if (!schemaPath) usage();

let schema;
try {
  schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
} catch (err) {
  console.error(`Failed to read schema: ${err.message}`);
  process.exit(1);
}

const raw = inputPath ? readFileSync(inputPath, 'utf8') : readStdin();

function run() {
  if (isRefusal(raw)) {
    console.log(JSON.stringify({ status: 'refusal' }, null, 2));
    process.exit(2);
  }

  if (isTruncated(raw.trim())) {
    console.log(JSON.stringify({ status: 'truncated' }, null, 2));
    process.exit(3);
  }

  const extracted = extractJson(raw);
  if (!extracted) {
    console.log(JSON.stringify({ status: 'unparseable' }, null, 2));
    process.exit(4);
  }

  const data = JSON.parse(extracted.text);
  const errors = validate(data, schema);

  if (errors.length > 0) {
    console.log(JSON.stringify({ status: 'invalid', repairs: extracted.repairs, errors }, null, 2));
    process.exit(5);
  }

  const status = extracted.repairs.length === 0 ? 'ok' : 'repaired';
  console.log(JSON.stringify({ status, repairs: extracted.repairs, data }, null, 2));
}

run();
