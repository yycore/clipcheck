import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { expandInputs } from "../src/inputs.js";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "clipcheck-inputs-"));
  writeFileSync(join(root, "first.mp4"), "");
  writeFileSync(join(root, "ignore.txt"), "");
  mkdirSync(join(root, "exports"));
  writeFileSync(join(root, "exports", "short-a.mov"), "");
  writeFileSync(join(root, "exports", "other.mov"), "");
  return root;
}

test("expands a bare Windows-style glob without dropping the wildcard", () => {
  const root = fixture();
  const previous = process.cwd();
  try {
    process.chdir(root);
    assert.deepEqual(expandInputs(["*.mp4"]), [join(root, "first.mp4")]);
  } finally {
    process.chdir(previous);
    rmSync(root, { recursive: true, force: true });
  }
});

test("expands a glob inside a directory", () => {
  const root = fixture();
  try {
    assert.deepEqual(expandInputs([join(root, "exports", "short-*.mov")]), [
      join(root, "exports", "short-a.mov"),
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("directory expansion filters to supported video extensions and de-duplicates", () => {
  const root = fixture();
  try {
    assert.deepEqual(expandInputs([root, join(root, "first.mp4")]), [join(root, "first.mp4")]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("missing literal inputs and empty patterns fail closed", () => {
  const root = fixture();
  try {
    assert.throws(() => expandInputs([join(root, "missing.mp4")]), /Input not found/);
    assert.throws(() => expandInputs([join(root, "*.webm")]), /No files matched pattern/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
