import { VERSION } from "./version.js";

export function buildReport(profile, files, toolErrors = []) {
  const summary = {
    files: files.length,
    passed: files.filter((file) => file.summary.status === "pass").length,
    failed: files.filter((file) => file.summary.status === "fail").length,
    warnings: files.reduce((total, file) => total + file.summary.warnings, 0),
    tool_errors: toolErrors.length,
  };
  return {
    schema_version: "yy.clipcheck/report/v1",
    tool: { name: "yy-clipcheck", version: VERSION },
    profile: {
      id: profile.id,
      label: profile.label,
      source_checked: profile.sourceChecked,
      source_urls: profile.sourceUrls,
    },
    summary,
    files,
    tool_errors: toolErrors,
  };
}

export function renderHuman(report) {
  const lines = [
    `ClipCheck ${report.tool.version} — ${report.profile.label}`,
    "",
  ];
  for (const file of report.files) {
    lines.push(`${file.summary.status.toUpperCase()} ${file.path}`);
    for (const check of file.checks) {
      const marker = check.status === "pass" ? "PASS" : check.level === "warning" ? "WARN" : "FAIL";
      if (check.status !== "pass" || check.level === "error") {
        lines.push(`  ${marker.padEnd(4)} ${check.id}: ${check.message}`);
        if (check.status !== "pass") {
          lines.push(`       expected ${check.expected}; observed ${check.observed ?? "not observed"}`);
        }
      }
    }
    lines.push("");
  }
  for (const error of report.tool_errors) {
    lines.push(`ERROR ${error.path}: ${error.message}`);
  }
  lines.push(
    `Summary: ${report.summary.passed} passed, ${report.summary.failed} failed, ${report.summary.warnings} warnings, ${report.summary.tool_errors} tool errors.`,
  );
  return `${lines.join("\n")}\n`;
}
