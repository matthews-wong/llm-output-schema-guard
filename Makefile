.PHONY: test validate

test:
	node --test

validate: test
	@echo "--- CLI smoke: fenced response (expect repaired) ---"
	node src/cli.js --schema fixtures/schemas/person.json --input fixtures/responses/fenced.txt
	@echo "--- CLI smoke: prose response (expect repaired) ---"
	node src/cli.js --schema fixtures/schemas/person.json --input fixtures/responses/prose.txt
	@echo "--- CLI smoke: refusal (exit code 2) ---"
	node src/cli.js --schema fixtures/schemas/person.json --input fixtures/responses/refusal.txt; \
		[ $$? -eq 2 ] && echo "PASS: exit 2" || (echo "FAIL: expected exit 2"; exit 1)
	@echo "--- CLI smoke: truncated (exit code 3) ---"
	node src/cli.js --schema fixtures/schemas/person.json --input fixtures/responses/truncated.txt; \
		[ $$? -eq 3 ] && echo "PASS: exit 3" || (echo "FAIL: expected exit 3"; exit 1)
	@echo "All validation checks passed."
