const PROFILE_DEFINITIONS = {
  "youtube-shorts": {
    id: "youtube-shorts",
    label: "YouTube Shorts",
    sourceChecked: "2026-08-01",
    sourceUrls: [
      "https://support.google.com/youtube/answer/15424877?hl=en",
      "https://support.google.com/youtube/answer/1722171?hl=en",
    ],
    rules: {
      maxDurationSeconds: 180,
      aspectRatioMin: 0,
      aspectRatioMax: 1,
      allowedContainers: ["mp4"],
      allowedVideoCodecs: ["h264"],
      allowedAudioCodecs: ["aac", "opus"],
      preferredAudioSampleRate: 48000,
      preferredPixelFormats: ["yuv420p"],
      requireProgressive: true,
      captionSidecar: "warning",
    },
    severity: {
      duration: "error",
      aspectRatio: "error",
      container: "warning",
      videoCodec: "warning",
      audioCodec: "warning",
      audioSampleRate: "warning",
      pixelFormat: "warning",
      progressive: "warning",
    },
  },
  "instagram-reels": {
    id: "instagram-reels",
    label: "Instagram Reels",
    sourceChecked: "2026-08-01",
    sourceUrls: ["https://www.facebook.com/help/1038071743007909"],
    rules: {
      aspectRatioMin: 9 / 16,
      aspectRatioMax: 1.91,
      minShortDimension: 720,
      minFps: 30,
      captionSidecar: "warning",
    },
    severity: {
      aspectRatio: "error",
      resolution: "error",
      frameRate: "error",
    },
  },
  "yy-vertical-v1": {
    id: "yy-vertical-v1",
    label: "YY vertical house profile v1",
    sourceChecked: "2026-08-01",
    sourceUrls: [],
    rules: {
      maxDurationSeconds: 60,
      aspectRatioExact: 9 / 16,
      aspectRatioTolerance: 0.002,
      minWidth: 1080,
      minHeight: 1920,
      minFps: 30,
      allowedContainers: ["mp4"],
      allowedVideoCodecs: ["h264"],
      allowedAudioCodecs: ["aac"],
      preferredAudioSampleRate: 48000,
      preferredPixelFormats: ["yuv420p"],
      requireProgressive: true,
      integratedLoudnessMin: -18,
      integratedLoudnessMax: -14,
      truePeakMax: -1,
      captionSidecar: "warning",
    },
    severity: {
      duration: "error",
      aspectRatio: "error",
      resolution: "error",
      frameRate: "error",
      container: "error",
      videoCodec: "error",
      audioCodec: "error",
      audioSampleRate: "error",
      pixelFormat: "error",
      progressive: "error",
      integratedLoudness: "error",
      truePeak: "error",
    },
  },
};

const OVERRIDABLE_KEYS = new Set([
  "maxDurationSeconds",
  "aspectRatioMin",
  "aspectRatioMax",
  "aspectRatioExact",
  "aspectRatioTolerance",
  "minShortDimension",
  "minWidth",
  "minHeight",
  "minFps",
  "allowedContainers",
  "allowedVideoCodecs",
  "allowedAudioCodecs",
  "preferredAudioSampleRate",
  "preferredPixelFormats",
  "requireProgressive",
  "integratedLoudnessMin",
  "integratedLoudnessMax",
  "truePeakMax",
  "captionSidecar",
]);

const RULE_SEVERITY = {
  maxDurationSeconds: "duration",
  aspectRatioMin: "aspectRatio",
  aspectRatioMax: "aspectRatio",
  aspectRatioExact: "aspectRatio",
  aspectRatioTolerance: "aspectRatio",
  minShortDimension: "resolution",
  minWidth: "resolution",
  minHeight: "resolution",
  minFps: "frameRate",
  allowedContainers: "container",
  allowedVideoCodecs: "videoCodec",
  allowedAudioCodecs: "audioCodec",
  preferredAudioSampleRate: "audioSampleRate",
  preferredPixelFormats: "pixelFormat",
  requireProgressive: "progressive",
  integratedLoudnessMin: "integratedLoudness",
  integratedLoudnessMax: "integratedLoudness",
  truePeakMax: "truePeak",
};

const POSITIVE_NUMBER_RULES = new Set([
  "maxDurationSeconds",
  "aspectRatioMin",
  "aspectRatioMax",
  "aspectRatioExact",
  "minShortDimension",
  "minWidth",
  "minHeight",
  "minFps",
  "preferredAudioSampleRate",
]);

const FINITE_NUMBER_RULES = new Set([
  "aspectRatioTolerance",
  "integratedLoudnessMin",
  "integratedLoudnessMax",
  "truePeakMax",
]);

const STRING_ARRAY_RULES = new Set([
  "allowedContainers",
  "allowedVideoCodecs",
  "allowedAudioCodecs",
  "preferredPixelFormats",
]);

function validateOverride(key, value) {
  if (POSITIVE_NUMBER_RULES.has(key)) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      throw new Error(`Rule override ${key} must be a positive finite number.`);
    }
    return;
  }
  if (FINITE_NUMBER_RULES.has(key)) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`Rule override ${key} must be a finite number.`);
    }
    if (key === "aspectRatioTolerance" && value < 0) {
      throw new Error("Rule override aspectRatioTolerance cannot be negative.");
    }
    return;
  }
  if (STRING_ARRAY_RULES.has(key)) {
    if (!Array.isArray(value) || value.length === 0 || value.some((item) => typeof item !== "string" || !item)) {
      throw new Error(`Rule override ${key} must be a non-empty array of strings.`);
    }
    return;
  }
  if (key === "requireProgressive" && typeof value !== "boolean") {
    throw new Error("Rule override requireProgressive must be a boolean.");
  }
  if (key === "captionSidecar" && !["error", "warning"].includes(value)) {
    throw new Error("Rule override captionSidecar must be error or warning.");
  }
}

export function listProfiles() {
  return Object.values(PROFILE_DEFINITIONS).map(({ id, label }) => ({ id, label }));
}

export function getProfile(id, overrides = {}) {
  const base = PROFILE_DEFINITIONS[id];
  if (!base) {
    throw new Error(`Unknown profile: ${id}`);
  }
  if (!overrides || Array.isArray(overrides) || typeof overrides !== "object") {
    throw new Error("Config overrides must be a JSON object.");
  }
  for (const key of Object.keys(overrides)) {
    if (!OVERRIDABLE_KEYS.has(key)) {
      throw new Error(`Unknown rule override: ${key}`);
    }
    validateOverride(key, overrides[key]);
  }
  const rules = { ...base.rules, ...overrides };
  if (rules.aspectRatioMin !== undefined && rules.aspectRatioMax !== undefined && rules.aspectRatioMin > rules.aspectRatioMax) {
    throw new Error("aspectRatioMin cannot exceed aspectRatioMax.");
  }
  if (
    rules.integratedLoudnessMin !== undefined &&
    rules.integratedLoudnessMax !== undefined &&
    rules.integratedLoudnessMin > rules.integratedLoudnessMax
  ) {
    throw new Error("integratedLoudnessMin cannot exceed integratedLoudnessMax.");
  }
  const severity = { ...base.severity };
  for (const key of Object.keys(overrides)) {
    const dimension = RULE_SEVERITY[key];
    if (dimension && severity[dimension] === undefined) severity[dimension] = "error";
  }
  return {
    ...base,
    sourceUrls: [...base.sourceUrls],
    rules,
    severity,
  };
}
