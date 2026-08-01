import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";

const VIDEO_EXTENSIONS = new Set([".mp4", ".mov", ".m4v", ".webm", ".mkv"]);

function wildcardRegex(pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped.replaceAll("*", ".*").replaceAll("?", ".")}$`, "i");
}

function expandOne(input) {
  const absolute = resolve(input);
  if (existsSync(absolute)) {
    const stats = statSync(absolute);
    if (stats.isFile()) return [absolute];
    if (stats.isDirectory()) {
      return readdirSync(absolute, { withFileTypes: true })
        .filter((entry) => entry.isFile() && VIDEO_EXTENSIONS.has(extname(entry.name).toLowerCase()))
        .map((entry) => join(absolute, entry.name))
        .sort();
    }
    return [];
  }
  if (!/[?*]/.test(input)) throw new Error(`Input not found: ${input}`);
  const directory = resolve(dirname(input));
  if (!existsSync(directory) || !statSync(directory).isDirectory()) {
    throw new Error(`Pattern directory not found: ${dirname(input)}`);
  }
  const pattern = wildcardRegex(basename(input));
  const matches = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && pattern.test(entry.name))
    .map((entry) => join(directory, entry.name))
    .sort();
  if (!matches.length) throw new Error(`No files matched pattern: ${input}`);
  return matches;
}

export function expandInputs(inputs) {
  const files = inputs.flatMap(expandOne);
  return [...new Set(files.map((file) => resolve(file)))].sort();
}
