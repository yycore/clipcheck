import assert from "node:assert/strict";
import test from "node:test";

import { parseLoudness, parseProbeDocument, probeMedia, ProbeError } from "../src/probe.js";

const PROBE_DOCUMENT = {
  streams: [
    {
      codec_type: "video",
      codec_name: "h264",
      profile: "High",
      width: 1080,
      height: 1920,
      pix_fmt: "yuv420p",
      field_order: "progressive",
      avg_frame_rate: "30000/1000",
      r_frame_rate: "30/1",
    },
    {
      codec_type: "audio",
      codec_name: "aac",
      sample_rate: "48000",
      channels: 2,
      channel_layout: "stereo",
    },
  ],
  format: {
    duration: "59.500000",
    format_name: "mov,mp4,m4a,3gp,3g2,mj2",
    size: "1000",
    bit_rate: "8000000",
  },
};

test("normalizes ffprobe JSON into stable measurements", () => {
  const media = parseProbeDocument(PROBE_DOCUMENT, { file: "clip.mp4" });
  assert.equal(media.format.durationSeconds, 59.5);
  assert.deepEqual(media.format.formatNames.slice(0, 2), ["mov", "mp4"]);
  assert.equal(media.video.aspectRatio, 0.5625);
  assert.equal(media.video.frameRate, 30);
  assert.equal(media.audio.sampleRate, 48000);
  assert.equal(media.format.fileExtension, "mp4");
});

test("applies phone rotation metadata to displayed dimensions and aspect ratio", () => {
  const rotated = structuredClone(PROBE_DOCUMENT);
  rotated.streams[0].width = 1920;
  rotated.streams[0].height = 1080;
  rotated.streams[0].side_data_list = [{ rotation: -90 }];
  const media = parseProbeDocument(rotated);
  assert.equal(media.video.width, 1080);
  assert.equal(media.video.height, 1920);
  assert.equal(media.video.rotationDegrees, 270);
  assert.equal(media.video.aspectRatio, 9 / 16);
});

test("uses sample aspect ratio when calculating displayed aspect ratio", () => {
  const anamorphic = structuredClone(PROBE_DOCUMENT);
  anamorphic.streams[0].width = 720;
  anamorphic.streams[0].height = 576;
  anamorphic.streams[0].sample_aspect_ratio = "16:15";
  const media = parseProbeDocument(anamorphic);
  assert.equal(media.video.aspectRatio, 4 / 3);
  assert.equal(media.video.sampleAspectRatio, 16 / 15);
});

test("rejects a probe document without a video stream", () => {
  assert.throws(
    () => parseProbeDocument({ streams: [], format: {} }),
    (error) => error instanceof ProbeError && error.code === "video_missing",
  );
});

test("extracts the final ebur128 summary", () => {
  const stderr = `I: -70.0 LUFS\nPeak: -20.0 dBFS\nSummary:\nI: -16.2 LUFS\nPeak: -1.5 dBFS\n`;
  assert.deepEqual(parseLoudness(stderr), {
    integratedLufs: -16.2,
    truePeakDbfs: -1.5,
  });
});

test("maps a missing ffprobe executable to a stable tool error", () => {
  assert.throws(
    () =>
      probeMedia("clip.mp4", () => ({
        status: null,
        error: { code: "ENOENT" },
        stderr: "",
      })),
    (error) => error instanceof ProbeError && error.code === "ffprobe_missing",
  );
});
