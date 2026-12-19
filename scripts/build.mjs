import { mkdir, readdir, copyFile, readFile, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const out = path.join(root, "dist");
const allowed = /\.(?:html|js|css|svg|png|jpe?g|webp|gif|ico|woff2?|ttf|otf|json|webmanifest)$/i;
const privateBuildFiles = new Set(["package.json", "package-lock.json"]);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const entries = await readdir(root, { withFileTypes: true });
const copied = [];

for (const entry of entries) {
  if (!entry.isFile() || !allowed.test(entry.name) || privateBuildFiles.has(entry.name)) continue;
  await copyFile(path.join(root, entry.name), path.join(out, entry.name));
  copied.push(entry.name);
}

if (!copied.includes("index.html") || !copied.includes("styles.css")) {
  throw new Error("Build failed: required index.html or styles.css is missing.");
}

// Parse-check every shipped JavaScript file before deployment.
for (const file of copied.filter(name => name.endsWith(".js"))) {
  const check = spawnSync(process.execPath, ["--check", path.join(out, file)], { encoding: "utf8" });
  if (check.status !== 0) {
    throw new Error(`Build failed: JavaScript syntax check failed for ${file}.\n${check.stderr || check.stdout}`);
  }
}

const html = await readFile(path.join(out, "index.html"), "utf8");
const localRefs = [...html.matchAll(/(?:src|href)=[\"']([^\"']+)[\"']/gi)]
  .map(match => match[1])
  .filter(ref => !/^(?:https?:)?\/\//i.test(ref) && !/^(?:#|data:|mailto:|tel:|javascript:)/i.test(ref));

for (const ref of localRefs) {
  const file = path.basename(ref.split(/[?#]/, 1)[0]);
  if (file && !copied.includes(file)) {
    throw new Error(`Build failed: referenced local asset is missing: ${ref}`);
  }
}

console.log(`Built ${copied.length} frontend assets into dist/. JavaScript syntax and local references passed.`);
