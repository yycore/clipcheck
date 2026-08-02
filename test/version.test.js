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

test("published package keeps the ClipCheck executable mapping", () => {
  const packageDocument = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  const executable = readFileSync(
    new URL("../bin/clipcheck.js", import.meta.url),
    "utf8",
  );

  assert.equal(packageDocument.bin?.clipcheck, "bin/clipcheck.js");
  assert.equal(executable.split(/\r?\n/, 1)[0], "#!/usr/bin/env node");
});
