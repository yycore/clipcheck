import assert from "node:assert/strict";
import test from "node:test";

import { getProfile } from "../src/profiles.js";
import { inspectFile } from "../src/run.js";

test("inspection composes probe, loudness, captions, and evaluation", () => {
  const media = {
    format: { durationSeconds: 43, formatNames: ["mp4"], sizeBytes: 1, bitRate: 1 },
    video: {
      codec: "h264",
      profile: "High",
      width: 1080,
      height: 1920,
      aspectRatio: 9 / 16,
      pixelFormat: "yuv420p",
      fieldOrder: "progressive",
      frameRate: 30,
    },
    audio: { codec: "aac", sampleRate: 48000, channels: 2, channelLayout: "stereo" },
  };
  const output = inspectFile("clip.mp4", getProfile("yy-vertical-v1"), {
    probeMedia: () => media,
    measureLoudness: () => ({ integratedLufs: -16.4, truePeakDbfs: -1.4 }),
    findCaptionSidecar: () => "clip.vtt",
  });
  assert.equal(output.summary.status, "pass");
  assert.equal(output.loudness.integratedLufs, -16.4);
});
