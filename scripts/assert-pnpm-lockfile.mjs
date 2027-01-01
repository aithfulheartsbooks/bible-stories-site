import fs from "node:fs";
import path from "node:path";

const foreignLockfiles = ["package-lock.json", "yarn.lock", "bun.lockb"];
const root = process.cwd();

for (const file of foreignLockfiles) {
  if (fs.existsSync(path.join(root, file))) {
    console.error(`This repo uses pnpm; delete ${file} and run pnpm install`);
    process.exit(1);
  }
}
