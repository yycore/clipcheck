#!/usr/bin/env node

import { parseArgs } from "node:util";

import { loadConfig } from "../src/config.js";
import { expandInputs } from "../src/inputs.js";
import { getProfile, listProfiles } from "../src/profiles.js";
import { ProbeError } from "../src/probe.js";
import { buildReport, renderHuman } from "../src/report.js";
import { inspectFile } from "../src/run.js";
import { VERSION } from "../src/version.js";

const HELP = `ClipCheck ${VERSION}

Usage:
  clipcheck [options] <file|directory|pattern> [...]

Options:
  --profile <id>   youtube-shorts, instagram-reels, or yy-vertical-v1
  --config <path>  JSON config with profile and/or rule overrides
  --json           Write the machine-readable report to stdout
  --list-profiles  List built-in profiles
  --help           Show this help
  --version        Show the version

Requires ffprobe on PATH. The yy-vertical-v1 loudness checks also use ffmpeg.
`;

function exitWith(message, code = 2) {
  process.stderr.write(`${message}\n`);
  process.exitCode = code;
}

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      profile: { type: "string", default: "youtube-shorts" },
      config: { type: "string" },
      json: { type: "boolean", default: false },
      "list-profiles": { type: "boolean", default: false },
      help: { type: "boolean", default: false },
      version: { type: "boolean", default: false },
    },
  });
} catch (error) {
  exitWith(error instanceof Error ? error.message : "Invalid arguments.");
}

if (parsed) {
  if (parsed.values.help) {
    process.stdout.write(HELP);
  } else if (parsed.values.version) {
    process.stdout.write(`${VERSION}\n`);
  } else if (parsed.values["list-profiles"]) {
    process.stdout.write(`${listProfiles().map((profile) => `${profile.id}\t${profile.label}`).join("\n")}\n`);
  } else {
    try {
      const config = parsed.values.config ? loadConfig(parsed.values.config) : {};
      const profile = getProfile(config.profile ?? parsed.values.profile, config.overrides);
      const files = expandInputs(parsed.positionals);
      if (!files.length) throw new Error("No readable video files matched the inputs.");
      const inspected = [];
      const toolErrors = [];
      for (const file of files) {
        try {
          inspected.push(inspectFile(file, profile));
        } catch (error) {
          toolErrors.push({
            path: file,
            code: error instanceof ProbeError ? error.code : "inspection_failed",
            message: error instanceof Error ? error.message : "Inspection failed.",
          });
        }
      }
      const report = buildReport(profile, inspected, toolErrors);
      process.stdout.write(parsed.values.json ? `${JSON.stringify(report, null, 2)}\n` : renderHuman(report));
      process.exitCode = toolErrors.length ? 2 : report.summary.failed ? 1 : 0;
    } catch (error) {
      exitWith(error instanceof Error ? error.message : "ClipCheck failed.");
    }
  }
}
