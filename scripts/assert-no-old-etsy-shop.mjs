import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SCAN_DIRS = ["app", "lib", "components", "public"];
const NEEDLE = "faithriversstudio";
const MESSAGE =
  "Old Etsy shop FaithRiversStudio is closed; use ETSY_SHOP_URL from lib/etsy.ts";
const GUARD_FILE = path.resolve(ROOT, "scripts/assert-no-old-etsy-shop.mjs");

function walk(dir, found) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, found);
      continue;
    }
    if (!entry.isFile()) continue;
    if (path.resolve(full) === GUARD_FILE) continue;
    const contents = fs.readFileSync(full);
    if (contents.toString("latin1").toLowerCase().includes(NEEDLE)) {
      found.push(path.relative(ROOT, full));
    }
  }
}

const hits = [];
for (const dir of SCAN_DIRS) {
  walk(path.join(ROOT, dir), hits);
}

if (hits.length > 0) {
  console.error(MESSAGE);
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}
