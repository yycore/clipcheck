import { spawnSync } from "node:child_process";
import { extname } from "node:path";

const TOOL_TIMEOUT_MS = 5 * 60 * 1000;

export class ProbeError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "ProbeError";
    this.code = code;
  }
}

export function runCommand(command, args) {
  return spawnSync(command, args, {
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 64 * 1024 * 1024,
    timeout: TOOL_TIMEOUT_MS,
  });
}

function parseRate(value) {
  if (typeof value !== "string" || !value) return null;
  const [numerator, denominator = "1"] = value.split("/").map(Number);
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }
  return numerator / denominator;
}

function safeNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseAspectRatio(value) {
  if (typeof value !== "string" || !value || value === "0:1") return null;
  const [numerator, denominator] = value.split(/[:/]/).map(Number);
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return null;
  return numerator / denominator;
}

function normalizeRotation(video) {
  const sideDataRotation = video.side_data_list?.find((item) => item.rotation !== undefined)?.rotation;
  const raw = safeNumber(sideDataRotation ?? video.tags?.rotate);
  if (raw === null) return 0;
  const normalized = ((Math.round(raw) % 360) + 360) % 360;
  return [0, 90, 180, 270].includes(normalized) ? normalized : 0;
}

function toolFailure(result, tool) {
  if (result?.error?.code === "ENOENT") {
    throw new ProbeError(`${tool}_missing`, `${tool} was not found on PATH.`);
  }
  if (result?.error?.code === "ETIMEDOUT") {
    throw new ProbeError(`${tool}_timeout`, `${tool} exceeded the five-minute inspection timeout.`);
  }
  const detail = String(result?.stderr ?? "").trim().split(/\r?\n/).at(-1);
  throw new ProbeError(`${tool}_failed`, `${tool} could not inspect the file${detail ? `: ${detail}` : "."}`);
}

export function parseProbeDocument(document, options = {}) {
  if (!document || typeof document !== "object" || !Array.isArray(document.streams)) {
    throw new ProbeError("ffprobe_invalid", "ffprobe returned an invalid JSON document.");
  }
  const video = document.streams.find((stream) => stream.codec_type === "video") ?? null;
  const audio = document.streams.find((stream) => stream.codec_type === "audio") ?? null;
  if (!video) {
    throw new ProbeError("video_missing", "No video stream was found.");
  }
  const codedWidth = safeNumber(video.width);
  const codedHeight = safeNumber(video.height);
  const rotationDegrees = normalizeRotation(video);
  const rotatesDimensions = rotationDegrees === 90 || rotationDegrees === 270;
  const width = rotatesDimensions ? codedHeight : codedWidth;
  const height = rotatesDimensions ? codedWidth : codedHeight;
  const sampleAspectRatio = parseAspectRatio(video.sample_aspect_ratio) ?? 1;
  const codedAspectRatio = codedWidth && codedHeight ? (codedWidth * sampleAspectRatio) / codedHeight : null;
  const aspectRatio = codedAspectRatio === null
    ? null
    : rotatesDimensions
      ? 1 / codedAspectRatio
      : codedAspectRatio;
  return {
    format: {
      durationSeconds: safeNumber(document.format?.duration),
      formatNames: String(document.format?.format_name ?? "")
        .split(",")
        .filter(Boolean),
      sizeBytes: safeNumber(document.format?.size),
      bitRate: safeNumber(document.format?.bit_rate),
      fileExtension: options.file ? extname(options.file).slice(1).toLowerCase() || null : null,
    },
    video: {
      codec: video.codec_name ?? null,
      profile: video.profile ?? null,
      width,
      height,
      codedWidth,
      codedHeight,
      rotationDegrees,
      sampleAspectRatio,
      aspectRatio,
      pixelFormat: video.pix_fmt ?? null,
      fieldOrder: video.field_order ?? null,
      frameRate: parseRate(video.avg_frame_rate) ?? parseRate(video.r_frame_rate),
    },
    audio: audio
      ? {
          codec: audio.codec_name ?? null,
          sampleRate: safeNumber(audio.sample_rate),
          channels: safeNumber(audio.channels),
          channelLayout: audio.channel_layout ?? null,
        }
      : null,
  };
}

export function probeMedia(file, runner = runCommand) {
  const result = runner("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration,format_name,size,bit_rate:stream=index,codec_type,codec_name,profile,width,height,sample_aspect_ratio,pix_fmt,field_order,avg_frame_rate,r_frame_rate,sample_rate,channels,channel_layout:stream_tags=rotate:stream_side_data=rotation",
    "-of",
    "json",
    file,
  ]);
  if (result?.status !== 0) toolFailure(result, "ffprobe");
  try {
    return parseProbeDocument(JSON.parse(result.stdout), { file });
  } catch (error) {
    if (error instanceof ProbeError) throw error;
    throw new ProbeError("ffprobe_invalid", "ffprobe returned malformed JSON.");
  }
}

export function parseLoudness(stderr) {
  const integrated = [...String(stderr).matchAll(/\bI:\s*(-?\d+(?:\.\d+)?)\s+LUFS/g)].at(-1);
  const peak = [...String(stderr).matchAll(/\bPeak:\s*(-?\d+(?:\.\d+)?)\s+dBFS/g)].at(-1);
  return {
    integratedLufs: integrated ? Number(integrated[1]) : null,
    truePeakDbfs: peak ? Number(peak[1]) : null,
  };
}

export function measureLoudness(file, runner = runCommand) {
  const result = runner("ffmpeg", [
    "-hide_banner",
    "-nostdin",
    "-nostats",
    "-i",
    file,
    "-filter_complex",
    "ebur128=peak=true",
    "-f",
    "null",
    "-",
  ]);
  if (result?.status !== 0) toolFailure(result, "ffmpeg");
  const measurement = parseLoudness(result.stderr);
  if (measurement.integratedLufs === null) {
    throw new ProbeError("loudness_unavailable", "ffmpeg did not return an integrated loudness measurement.");
  }
  return measurement;
}
