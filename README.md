# llm-output-schema-guard

Validate and repair LLM JSON output against schemas. Handles the messy reality of
model responses: JSON wrapped in code fences, text mixed with JSON, partial truncation
at token limits, and refusal phrases.

## What it does

LLM output is untrusted input. This library provides a pipeline that:

1. **Repairs** common formatting issues before parsing — strips Markdown code fences,
   extracts the first JSON object or array from prose, trims leading/trailing noise.
2. **Detects refusals** — identifies responses like "I cannot", "I'm sorry, I can't"
   before attempting to parse them as data.
3. **Detects truncation** — checks whether a response is cut off mid-JSON (unbalanced
   braces/brackets, trailing commas) and reports it as a distinct failure mode.
4. **Validates** the repaired output against a JSON Schema — missing required fields,
   wrong types, and additional unexpected fields are all caught.
5. **Reports structured results** — every outcome is a typed `GuardResult`: `ok`,
   `repaired`, `refusal`, `truncated`, or `invalid`.

The provider seam is a small interface (`complete(prompt) → string`). A deterministic
fake provider ships with the library so the whole thing is testable with no network
access and no model API key.

## Project layout

```
src/
  guard.js          # main pipeline: repair → detect → validate
  repair.js         # JSON extraction and fence-stripping
  detect.js         # refusal and truncation detection
  validate.js       # JSON Schema validation (no external dependency)
  provider.js       # provider interface + FakeProvider
  cli.js            # command-line interface
test/
  guard.test.js     # integration tests covering all GuardResult variants
  repair.test.js    # unit tests for extraction/repair strategies
  detect.test.js    # unit tests for refusal and truncation detection
  validate.test.js  # unit tests for schema validation
fixtures/
  schemas/          # sample schemas used in tests
  responses/        # recorded fake provider responses
```

## Usage

```js
import { SchemaGuard } from './src/guard.js';
import { FakeProvider } from './src/provider.js';

const guard = new SchemaGuard({
  provider: new FakeProvider([
    '```json\n{"name":"Alice","age":30}\n```',
  ]),
  schema: {
    type: 'object',
    required: ['name', 'age'],
    properties: {
      name: { type: 'string' },
      age:  { type: 'number' },
    },
    additionalProperties: false,
  },
});

const result = await guard.run('Extract the person details.');
// { status: 'repaired', data: { name: 'Alice', age: 30 }, repairs: ['stripped_fence'] }
```

### CLI

```bash
# Validate a recorded response against a schema
node src/cli.js --schema fixtures/schemas/person.json --input fixtures/responses/fenced.txt

# Read response from stdin
echo '{"name":"Bob","age":25}' | node src/cli.js --schema fixtures/schemas/person.json
```

## Validation

```bash
node --test
```

All tests run offline against fixture data — no API key needed.

## Design notes

**Why repair before validate?** Models frequently wrap JSON in Markdown fences or add
a preamble sentence. Refusing to parse these would add friction with no safety benefit
— the security concern is about *executing* model output, not parsing it.

**Why distinguish truncation from invalid?** Truncation is a recoverable error: retry
with a larger token budget or a shorter prompt. Invalid schema is not: the model
produced structurally correct JSON that disagrees with your expected shape, which
usually means your prompt needs updating.

**Why no external schema-validation library?** The subset of JSON Schema needed here
(`type`, `required`, `properties`, `additionalProperties`, `items`, `enum`) fits in
~80 lines. Zero runtime dependencies keeps the library installable in seconds.
