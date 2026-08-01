import assert from "node:assert/strict";
import test from "node:test";

import { buildReport, renderHuman } from "../src/report.js";
import { getProfile } from "../src/profiles.js";

test("builds a deterministic v1 JSON report and readable summary", () => {
  const file = {
    path: "clip.mp4",
    media: {},
    loudness: null,
    checks: [
      {
        id: "duration",
        level: "error",
        status: "pass",
        expected: "≤ 180s",
        observed: "10s",
        message: "Duration is within the profile limit.",
      },
    ],
    summary: { status: "pass", passed: 1, error_failures: 0, warnings: 0 },
  };
  const report = buildReport(getProfile("youtube-shorts"), [file]);
  assert.equal(report.schema_version, "yy.clipcheck/report/v1");
  assert.deepEqual(report.summary, {
    files: 1,
    passed: 1,
    failed: 0,
    warnings: 0,
    tool_errors: 0,
  });
  assert.match(renderHuman(report), /PASS clip\.mp4/);
  assert.match(renderHuman(report), /1 passed, 0 failed/);
});
