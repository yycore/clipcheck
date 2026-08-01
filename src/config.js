import { readFileSync } from "node:fs";

export function loadConfig(path) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`Could not read config ${path}: ${error instanceof Error ? error.message : "invalid JSON"}`);
  }
  if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
    throw new Error("Config must be a JSON object.");
  }
  const allowed = new Set(["profile", "overrides"]);
  for (const key of Object.keys(parsed)) {
    if (!allowed.has(key)) throw new Error(`Unknown config field: ${key}`);
  }
  if (parsed.profile !== undefined && typeof parsed.profile !== "string") {
    throw new Error("Config profile must be a string.");
  }
  return { profile: parsed.profile, overrides: parsed.overrides ?? {} };
}
