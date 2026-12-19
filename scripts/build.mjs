import { mkdir, readdir, copyFile, readFile, rm } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const out = path.join(root, "dist");
const allowed = /\.(?:html|js|css|svg|png|jpe?g|webp|gif|ico|woff2?|ttf|otf|json|webmanifest)$/i;

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const entries = await readdir(root, { withFileTypes: true });
const copied = [];

for (const entry of entries) {
  if (!entry.isFile() || !allowed.test(entry.name)) continue;
  await copyFile(path.join(root, entry.name), path.join(out, entry.name));
  copied.push(entry.name);
}

if (!copied.includes("index.html") || !copied.includes("styles.css")) {
  throw new Error("Build failed: required index.html or styles.css is missing.");
}

const html = await readFile(path.join(out, "index.html"), "utf8");
const localRefs = [...html.matchAll(/(?:src|href)=[\"']([^\\"']+)[\"']/gi)]
  .map(match => match[1])
  .filter(ref => !/^(?:https?:)?\/\//i.test(ref) && !ref.startsWith("#") && !ref.startsWith("data:"));

for (const ref of localRefs) {
  const file = path.basename(ref.split(/[?#]/, 1)[0]);
  if (file && !copied.includes(file)) {
    throw new Error(`Build failed: referenced local asset is missing: ${ref}`);
  }
}

console.log(`Built ${copied.length} root-level frontend assets into dist/.`);
