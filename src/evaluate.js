function result(id, level, status, expected, observed, message) {
  return { id, level, status, expected, observed, message };
}

function observedText(value, suffix = "") {
  return value === null || value === undefined ? "not observed" : `${value}${suffix}`;
}

function includesNormalized(values, observed) {
  return values.map((value) => String(value).toLowerCase()).includes(String(observed).toLowerCase());
}

function checkRange(id, level, value, min, max, suffix, label) {
  if (value === null) {
    return result(id, level, "not_observed", `${min}–${max}${suffix}`, null, `${label} was not observed.`);
  }
  const pass = value >= min && value <= max;
  return result(
    id,
    level,
    pass ? "pass" : "fail",
    `${min}–${max}${suffix}`,
    `${value}${suffix}`,
    pass ? `${label} is within the profile range.` : `${label} is outside the profile range.`,
  );
}

export function evaluateMedia(media, profile, context = {}) {
  const rules = profile.rules;
  const severity = profile.severity;
  const checks = [];
  const duration = media.format.durationSeconds;

  if (rules.maxDurationSeconds !== undefined) {
    const pass = duration !== null && duration <= rules.maxDurationSeconds;
    checks.push(result(
      "duration",
      severity.duration,
      duration === null ? "not_observed" : pass ? "pass" : "fail",
      `≤ ${rules.maxDurationSeconds}s`,
      observedText(duration, "s"),
      pass ? "Duration is within the profile limit." : "Duration exceeds the profile limit or was not observed.",
    ));
  }

  const ratio = media.video.aspectRatio;
  if (rules.aspectRatioExact !== undefined) {
    const tolerance = rules.aspectRatioTolerance ?? 0.001;
    const pass = ratio !== null && Math.abs(ratio - rules.aspectRatioExact) <= tolerance;
    checks.push(result(
      "aspect_ratio",
      severity.aspectRatio,
      ratio === null ? "not_observed" : pass ? "pass" : "fail",
      `${rules.aspectRatioExact.toFixed(4)} ± ${tolerance}`,
      ratio === null ? null : ratio.toFixed(4),
      pass ? "Aspect ratio matches the profile." : "Aspect ratio does not match the profile.",
    ));
  } else if (rules.aspectRatioMin !== undefined || rules.aspectRatioMax !== undefined) {
    const min = rules.aspectRatioMin ?? Number.NEGATIVE_INFINITY;
    const max = rules.aspectRatioMax ?? Number.POSITIVE_INFINITY;
    checks.push(checkRange("aspect_ratio", severity.aspectRatio, ratio, min, max, "", "Aspect ratio"));
  }

  if (rules.minWidth !== undefined || rules.minHeight !== undefined) {
    const pass =
      media.video.width !== null &&
      media.video.height !== null &&
      media.video.width >= (rules.minWidth ?? 0) &&
      media.video.height >= (rules.minHeight ?? 0);
    checks.push(result(
      "resolution",
      severity.resolution,
      media.video.width === null || media.video.height === null ? "not_observed" : pass ? "pass" : "fail",
      `≥ ${rules.minWidth ?? 0}×${rules.minHeight ?? 0}`,
      media.video.width === null || media.video.height === null ? null : `${media.video.width}×${media.video.height}`,
      pass ? "Resolution meets the profile minimum." : "Resolution is below the profile minimum.",
    ));
  } else if (rules.minShortDimension !== undefined) {
    const dimension =
      media.video.width === null || media.video.height === null
        ? null
        : Math.min(media.video.width, media.video.height);
    const pass = dimension !== null && dimension >= rules.minShortDimension;
    checks.push(result(
      "resolution",
      severity.resolution,
      dimension === null ? "not_observed" : pass ? "pass" : "fail",
      `short dimension ≥ ${rules.minShortDimension}px`,
      dimension === null ? null : `${dimension}px`,
      pass ? "Resolution meets the profile minimum." : "Resolution is below the profile minimum.",
    ));
  }

  if (rules.minFps !== undefined) {
    const fps = media.video.frameRate;
    const pass = fps !== null && fps >= rules.minFps;
    checks.push(result(
      "frame_rate",
      severity.frameRate,
      fps === null ? "not_observed" : pass ? "pass" : "fail",
      `≥ ${rules.minFps} fps`,
      observedText(fps, " fps"),
      pass ? "Frame rate meets the profile minimum." : "Frame rate is below the profile minimum or was not observed.",
    ));
  }

  if (rules.allowedContainers) {
    const extension = media.format.fileExtension;
    const pass = extension
      ? includesNormalized(rules.allowedContainers, extension)
      : media.format.formatNames.some((name) => includesNormalized(rules.allowedContainers, name));
    checks.push(result(
      "container",
      severity.container,
      pass ? "pass" : "fail",
      rules.allowedContainers.join(", "),
      extension ?? (media.format.formatNames.join(", ") || null),
      pass ? "Container is in the profile set." : "Container is outside the profile set.",
    ));
  }

  if (rules.allowedVideoCodecs) {
    const pass = includesNormalized(rules.allowedVideoCodecs, media.video.codec);
    checks.push(result(
      "video_codec",
      severity.videoCodec,
      media.video.codec === null ? "not_observed" : pass ? "pass" : "fail",
      rules.allowedVideoCodecs.join(", "),
      media.video.codec,
      pass ? "Video codec is in the profile set." : "Video codec is outside the profile set.",
    ));
  }

  if (rules.allowedAudioCodecs) {
    const codec = media.audio?.codec ?? null;
    const pass = codec !== null && includesNormalized(rules.allowedAudioCodecs, codec);
    checks.push(result(
      "audio_codec",
      severity.audioCodec,
      codec === null ? "not_observed" : pass ? "pass" : "fail",
      rules.allowedAudioCodecs.join(", "),
      codec,
      pass ? "Audio codec is in the profile set." : "Audio codec is outside the profile set.",
    ));
  }

  if (rules.preferredAudioSampleRate) {
    const sampleRate = media.audio?.sampleRate ?? null;
    const pass = sampleRate === rules.preferredAudioSampleRate;
    checks.push(result(
      "audio_sample_rate",
      severity.audioSampleRate,
      sampleRate === null ? "not_observed" : pass ? "pass" : "fail",
      `${rules.preferredAudioSampleRate} Hz`,
      observedText(sampleRate, " Hz"),
      pass ? "Audio sample rate matches the profile." : "Audio sample rate differs from the profile.",
    ));
  }

  if (rules.preferredPixelFormats) {
    const pass = includesNormalized(rules.preferredPixelFormats, media.video.pixelFormat);
    checks.push(result(
      "pixel_format",
      severity.pixelFormat,
      media.video.pixelFormat === null ? "not_observed" : pass ? "pass" : "fail",
      rules.preferredPixelFormats.join(", "),
      media.video.pixelFormat,
      pass ? "Pixel format is in the profile set." : "Pixel format is outside the profile set.",
    ));
  }

  if (rules.requireProgressive) {
    const pass = media.video.fieldOrder === "progressive";
    checks.push(result(
      "progressive_scan",
      severity.progressive,
      media.video.fieldOrder === null ? "not_observed" : pass ? "pass" : "fail",
      "progressive",
      media.video.fieldOrder,
      pass ? "Video is progressive." : "Video is interlaced or scan order was not observed.",
    ));
  }

  if (rules.integratedLoudnessMin !== undefined && rules.integratedLoudnessMax !== undefined) {
    checks.push(checkRange(
      "integrated_loudness",
      severity.integratedLoudness,
      context.loudness?.integratedLufs ?? null,
      rules.integratedLoudnessMin,
      rules.integratedLoudnessMax,
      " LUFS",
      "Integrated loudness",
    ));
  }

  if (rules.truePeakMax !== undefined) {
    const peak = context.loudness?.truePeakDbfs ?? null;
    const pass = peak !== null && peak <= rules.truePeakMax;
    checks.push(result(
      "true_peak",
      severity.truePeak,
      peak === null ? "not_observed" : pass ? "pass" : "fail",
      `≤ ${rules.truePeakMax} dBFS`,
      observedText(peak, " dBFS"),
      pass ? "True peak is within the profile limit." : "True peak exceeds the profile limit or was not observed.",
    ));
  }

  if (rules.captionSidecar) {
    checks.push(result(
      "caption_sidecar",
      rules.captionSidecar,
      context.captionSidecar ? "pass" : "fail",
      "matching .srt or .vtt sidecar",
      context.captionSidecar ?? null,
      context.captionSidecar ? "A caption sidecar is present." : "No matching caption sidecar was found; platform-native captions may still be added later.",
    ));
  }

  return checks;
}

export function summarizeChecks(checks) {
  const errorFailures = checks.filter(
    (check) => check.level === "error" && check.status !== "pass",
  ).length;
  const warnings = checks.filter(
    (check) => check.level === "warning" && check.status !== "pass",
  ).length;
  return {
    status: errorFailures ? "fail" : "pass",
    passed: checks.filter((check) => check.status === "pass").length,
    error_failures: errorFailures,
    warnings,
  };
}
