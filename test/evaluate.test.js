import assert from "node:assert/strict";
import test from "node:test";

import { evaluateMedia, summarizeChecks } from "../src/evaluate.js";
import { getProfile } from "../src/profiles.js";

function compliantMedia(overrides = {}) {
  return {
    format: {
      durationSeconds: 59,
      formatNames: ["mov", "mp4"],
      fileExtension: "mp4",
      sizeBytes: 1000,
      bitRate: 8_000_000,
      ...overrides.format,
    },
    video: {
      codec: "h264",
      profile: "High",
      width: 1080,
      height: 1920,
      aspectRatio: 9 / 16,
      pixelFormat: "yuv420p",
      fieldOrder: "progressive",
      frameRate: 30,
      ...overrides.video,
    },
    audio: {
      codec: "aac",
      sampleRate: 48000,
      channels: 2,
      channelLayout: "stereo",
      ...overrides.audio,
    },
  };
}

test("the YY house profile accepts a compliant vertical clip", () => {
  const checks = evaluateMedia(compliantMedia(), getProfile("yy-vertical-v1"), {
    loudness: { integratedLufs: -16.2, truePeakDbfs: -1.5 },
    captionSidecar: "clip.srt",
  });
  assert.equal(summarizeChecks(checks).status, "pass");
  assert.ok(checks.every((check) => check.status === "pass"));
});

test("a landscape clip fails the YouTube Shorts classification boundary", () => {
  const media = compliantMedia({
    video: { width: 1920, height: 1080, aspectRatio: 16 / 9 },
  });
  const checks = evaluateMedia(media, getProfile("youtube-shorts"), {});
  const aspect = checks.find((check) => check.id === "aspect_ratio");
  assert.equal(aspect.status, "fail");
  assert.equal(aspect.level, "error");
  assert.equal(summarizeChecks(checks).status, "fail");
});

test("a 181-second vertical clip fails YouTube while 180 seconds passes", () => {
  const profile = getProfile("youtube-shorts");
  const pass = evaluateMedia(
    compliantMedia({ format: { durationSeconds: 180 } }),
    profile,
    {},
  );
  const fail = evaluateMedia(
    compliantMedia({ format: { durationSeconds: 181 } }),
    profile,
    {},
  );
  assert.equal(pass.find((check) => check.id === "duration").status, "pass");
  assert.equal(fail.find((check) => check.id === "duration").status, "fail");
});

test("caption absence is a warning and does not fail the file", () => {
  const checks = evaluateMedia(compliantMedia(), getProfile("youtube-shorts"), {
    captionSidecar: null,
  });
  assert.equal(checks.find((check) => check.id === "caption_sidecar").level, "warning");
  assert.equal(summarizeChecks(checks).status, "pass");
  assert.equal(summarizeChecks(checks).warnings, 1);
});

test("an override-added rule fails closed", () => {
  const checks = evaluateMedia(
    compliantMedia({ video: { frameRate: 30 } }),
    getProfile("youtube-shorts", { minFps: 60 }),
    {},
  );
  const frameRate = checks.find((check) => check.id === "frame_rate");
  assert.equal(frameRate.level, "error");
  assert.equal(frameRate.status, "fail");
  assert.equal(summarizeChecks(checks).status, "fail");
});

test("strict MP4 profiles do not mistake MOV for MP4 family", () => {
  const checks = evaluateMedia(
    compliantMedia({ format: { fileExtension: "mov" } }),
    getProfile("yy-vertical-v1"),
    { loudness: { integratedLufs: -16, truePeakDbfs: -1.5 }, captionSidecar: "clip.srt" },
  );
  assert.equal(checks.find((check) => check.id === "container").status, "fail");
});

test("missing audio is observable as a profile failure", () => {
  const media = compliantMedia();
  media.audio = null;
  const checks = evaluateMedia(media, getProfile("youtube-shorts"), {});
  assert.equal(checks.find((check) => check.id === "audio_codec").status, "not_observed");
  assert.equal(checks.find((check) => check.id === "audio_sample_rate").status, "not_observed");
});
