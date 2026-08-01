import { existsSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";

import { evaluateMedia, summarizeChecks } from "./evaluate.js";
import { measureLoudness, probeMedia } from "./probe.js";

function findCaptionSidecar(file) {
  const stem = basename(file, extname(file));
  for (const extension of [".srt", ".vtt"]) {
    const candidate = join(dirname(file), `${stem}${extension}`);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

export function inspectFile(file, profile, dependencies = {}) {
  const probe = dependencies.probeMedia ?? probeMedia;
  const loudnessProbe = dependencies.measureLoudness ?? measureLoudness;
  const captionFinder = dependencies.findCaptionSidecar ?? findCaptionSidecar;
  const media = probe(file);
  let loudness = null;
  if (media.audio && profile.rules.integratedLoudnessMin !== undefined) {
    loudness = loudnessProbe(file);
  }
  const checks = evaluateMedia(media, profile, {
    loudness,
    captionSidecar: captionFinder(file),
  });
  return {
    path: file,
    media,
    loudness,
    checks,
    summary: summarizeChecks(checks),
  };
}
