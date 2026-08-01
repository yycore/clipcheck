import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

import { getProfile } from "../src/profiles.js";
import { buildReport } from "../src/report.js";
import { inspectFile } from "../src/run.js";

test("generated reports conform to the published v1 JSON schema", () => {
  const schema = JSON.parse(
    readFileSync(new URL("../schemas/report-v1.schema.json", import.meta.url), "utf8"),
  );
  const media = {
    format: {
      durationSeconds: 54,
      formatNames: ["mov", "mp4"],
      sizeBytes: 1234,
      bitRate: 2_000_000,
      fileExtension: "mp4",
    },
    video: {
      codec: "h264",
      profile: "High",
      width: 1080,
      height: 1920,
      codedWidth: 1080,
      codedHeight: 1920,
      rotationDegrees: 0,
      sampleAspectRatio: 1,
      aspectRatio: 9 / 16,
      pixelFormat: "yuv420p",
      fieldOrder: "progressive",
      frameRate: 30,
    },
    audio: {
      codec: "aac",
      sampleRate: 48000,
      channels: 2,
      channelLayout: "stereo",
    },
  };
  const profile = getProfile("yy-vertical-v1");
  const file = inspectFile("clip.mp4", profile, {
    probeMedia: () => media,
    measureLoudness: () => ({ integratedLufs: -16.2, truePeakDbfs: -1.5 }),
    findCaptionSidecar: () => null,
  });
  const report = buildReport(profile, [file]);
  const ajv = new Ajv2020({ allErrors: true, strict: true, allowUnionTypes: true });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  assert.equal(validate(report), true, JSON.stringify(validate.errors, null, 2));
});
