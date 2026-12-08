import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CLIENT_SRC = path.join(ROOT, "client", "src");

const ALLOWED_HEX_FILES = new Set([
  path.join(CLIENT_SRC, "styles", "tokens.css"),
  path.join(CLIENT_SRC, "components", "scene", "sceneColors.ts"),
]);

const HEX_RE = /#[0-9a-fA-F]{3,8}\b/g;
const RGB_RE = /\b(?:rgb|rgba|hsl|hsla)\s*\(/g;

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      walk(full, files);
    } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

const violations = [];
for (const file of walk(CLIENT_SRC)) {
  if (ALLOWED_HEX_FILES.has(file)) continue;
  // Skip untouched starter shadcn files we don't author raw hex in
  const content = fs.readFileSync(file, "utf-8");
  const lines = content.split("\n");
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) return;
    if (HEX_RE.test(line)) {
      HEX_RE.lastIndex = 0;
      violations.push(`${path.relative(ROOT, file)}:${idx + 1}: literal hex colour found`);
    }
    if (RGB_RE.test(line)) {
      RGB_RE.lastIndex = 0;
      violations.push(`${path.relative(ROOT, file)}:${idx + 1}: literal rgb()/hsl() colour found`);
    }
  });
}

if (violations.length > 0) {
  console.error("Design token lint failed:");
  for (const v of violations.slice(0, 40)) {
    console.error("  " + v);
  }
  process.exit(1);
}

console.log("lint:design passed — zero colour literals outside tokens.css and sceneColors.ts.");
