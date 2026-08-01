import assert from "node:assert/strict";
import test from "node:test";

import { getProfile, listProfiles } from "../src/profiles.js";

test("publishes the three explicit profile identifiers", () => {
  assert.deepEqual(
    listProfiles().map((profile) => profile.id),
    ["youtube-shorts", "instagram-reels", "yy-vertical-v1"],
  );
});

test("YouTube Shorts uses the current three-minute classification boundary", () => {
  const profile = getProfile("youtube-shorts");
  assert.equal(profile.rules.maxDurationSeconds, 180);
  assert.equal(profile.rules.aspectRatioMax, 1);
  assert.equal(profile.severity.duration, "error");
  assert.equal(profile.severity.videoCodec, "warning");
});

test("known overrides are isolated and unknown overrides fail closed", () => {
  const modified = getProfile("yy-vertical-v1", { maxDurationSeconds: 75 });
  const original = getProfile("yy-vertical-v1");
  assert.equal(modified.rules.maxDurationSeconds, 75);
  assert.equal(original.rules.maxDurationSeconds, 60);
  assert.throws(
    () => getProfile("yy-vertical-v1", { mysteryRule: true }),
    /Unknown rule override/,
  );
});

test("a newly enabled rule defaults to error severity", () => {
  const profile = getProfile("youtube-shorts", { minFps: 60 });
  assert.equal(profile.severity.frameRate, "error");
});

test("override values are type checked and invalid ranges fail closed", () => {
  assert.throws(
    () => getProfile("youtube-shorts", { allowedContainers: "mp4" }),
    /non-empty array of strings/,
  );
  assert.throws(
    () => getProfile("instagram-reels", { captionSidecar: "warn" }),
    /must be error or warning/,
  );
  assert.throws(
    () => getProfile("instagram-reels", { aspectRatioMin: 2, aspectRatioMax: 1 }),
    /cannot exceed/,
  );
});
