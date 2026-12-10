import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(
  new URL("../.github/workflows/seller-dashboard-checks.yml", import.meta.url),
  "utf8",
);

test("seller dashboard workflow grants only read access to repository contents", () => {
  assert.match(workflow, /^permissions:\s*\n\s+contents:\s*read\s*$/m);
  assert.doesNotMatch(workflow, /^\s+(?:contents|pull-requests|issues):\s*write\s*$/m);
});

test("seller dashboard syntax job has a bounded execution time", () => {
  assert.match(workflow, /^\s+timeout-minutes:\s*10\s*$/m);
});
