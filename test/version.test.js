import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { VERSION } from "../src/version.js";

test("runtime version stays synchronized with package metadata", () => {
  const packageDocument = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  assert.equal(VERSION, packageDocument.version);
});
