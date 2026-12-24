import fs from "node:fs";
import path from "node:path";

const pkgPath = path.resolve("package.json");
const swPath = path.resolve("public/sw.js");

const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const version = pkg.version;

if (!version || typeof version !== "string") {
  throw new Error('Missing valid "version" field in package.json');
}

const sw = fs.readFileSync(swPath, "utf8");
const nextCacheLine = `const CACHE_NAME = "knowmood-${version}";`;
const updated = sw.replace(
  /const\s+CACHE_NAME\s*=\s*["']knowmood-[^"']*["'];/,
  nextCacheLine
);

if (updated !== sw) {
  fs.writeFileSync(swPath, updated, "utf8");
  console.log(`Synced SW cache name to ${version}`);
} else {
  console.log(`SW cache name already at ${version}`);
}
