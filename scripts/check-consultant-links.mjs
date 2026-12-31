#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TARGET_DIRS = ["app", "lib"];
const EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs"]);

const ID_LINK_PATTERN = /\/consultants\/\$\{[^}\n]*\bid\b[^}\n]*\}/g;
const SITEURL_ID_LINK_PATTERN = /siteUrl\(\s*[`\"][^`\"]*\/consultants\/\$\{[^}\n]*\bid\b[^}\n]*\}[^`\"]*[`\"]/g;

const ALLOWLIST = [
  /\/api\/consultants\//,
  /app\/api\/admin\/dev-tools\//,
  /app\/api\/admin\/vault-creators\//,
  /\/consultants\/\$\{[^}]*\}\/(edit|portfolio\/edit|resources\/edit|workspace\/edit)/,
  /\?training=manage/,
  /consultantPublicPath\(/,
  /consultantPathBase/,
];

function walk(dirPath, files = []) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === ".next" || entry.name === "node_modules" || entry.name === ".git") continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, files);
      continue;
    }
    if (EXTENSIONS.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}

function isAllowed(line) {
  return ALLOWLIST.some((rule) => rule.test(line));
}

function findViolations(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split(/\r?\n/);
  const violations = [];

  lines.forEach((line, index) => {
    const hasIdTemplateLink = ID_LINK_PATTERN.test(line) || SITEURL_ID_LINK_PATTERN.test(line);
    ID_LINK_PATTERN.lastIndex = 0;
    SITEURL_ID_LINK_PATTERN.lastIndex = 0;

    if (!hasIdTemplateLink) return;
    if (isAllowed(line)) return;

    violations.push({
      lineNumber: index + 1,
      snippet: line.trim(),
    });
  });

  return violations;
}

function toRelativePath(filePath) {
  return path.relative(ROOT, filePath).replace(/\\/g, "/");
}

function main() {
  const allFiles = TARGET_DIRS
    .map((dir) => path.join(ROOT, dir))
    .filter((dirPath) => fs.existsSync(dirPath))
    .flatMap((dirPath) => walk(dirPath));

  const allViolations = [];

  for (const filePath of allFiles) {
    const violations = findViolations(filePath);
    if (!violations.length) continue;
    allViolations.push({
      filePath: toRelativePath(filePath),
      violations,
    });
  }

  if (!allViolations.length) {
    console.log("No non-canonical consultant profile links found.");
    process.exit(0);
  }

  console.error("Found potential non-canonical consultant profile links:");
  for (const entry of allViolations) {
    for (const violation of entry.violations) {
      console.error(`- ${entry.filePath}:${violation.lineNumber} -> ${violation.snippet}`);
    }
  }

  process.exit(1);
}

main();
