import { build } from "esbuild";
import './fix-three-period.mjs';

await build({
  entryPoints: ["src/browser-loader.ts"],
  bundle: true,
  format: "iife",
  target: "es2022",
  minify: true,
  outfile: "app-loader.js"
});

// Production applies its homepage overlays before this build. Derive the homepage
// script from that final input so the existing overlays keep their verified hashes.
const { readFile, writeFile } = await import("node:fs/promises");
const { createHash } = await import("node:crypto");
const original = await readFile("site-sync.js", "utf8");
const marker = "link.rel='noopener noreferrer';link.addEventListener('click',()=>sendAdEvent('popup','click'))";
if (original.split(marker).length !== 2) throw new Error("Expected one homepage popup link");
const patched = original.replace(marker, [
  "if(location.hostname==='tx123lh.q3665.com' && link.origin==='https://s3mstj9a.njjti.com'){",
  "link.rel='noopener';link.referrerPolicy='origin';",
  "}else{link.rel='noopener noreferrer';}",
  "link.addEventListener('click',()=>sendAdEvent('popup','click'))"
].join(""));
const version = createHash("sha256").update(patched).digest("hex").slice(0, 16);
const asset = "site-sync-forum-" + version + ".js";
const html = await readFile("index.html", "utf8");
const source = /(<script src=")(?:site-sync\.js\?v=\d+|site-sync-forum-[a-f0-9]{16}\.js)("><\/script>)/g;
if (Array.from(html.matchAll(source)).length !== 1) throw new Error("Expected one homepage script");
await writeFile(asset, patched);
await writeFile("index.html", html.replace(source, (_, before, after) => before + asset + after));
