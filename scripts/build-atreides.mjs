// Builds the Atreides demo from the vendor/atreides submodule: the bot's own code, bundled for the browser,
// and the game's word list. Both land in public/demos/atreides/, which git ignores.
import { build } from "esbuild";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const vendor = "vendor/atreides";
if (!existsSync(`${vendor}/atreides/src/strategy.ts`)) {
  throw new Error(`${vendor} is empty. Run: git submodule update --init`);
}
const out = "public/demos/atreides";
await mkdir(out, { recursive: true });
await build({
  entryPoints: ["demos/atreides/engine.ts"],
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "AtreidesGame",
  platform: "browser",
  alias: { "node:fs": "./demos/atreides/stubs/fs.js", "node:path": "./demos/atreides/stubs/path.js", "node:url": "./demos/atreides/stubs/url.js" },
  // Atreides's config reads process.env and import.meta for its optional files; in the browser both are empty.
  banner: { js: "var process = { env: {} };" },
  outfile: `${out}/engine.js`,
  logLevel: "error",
});
const words = (await readFile(`${vendor}/spacetimedb/wordlist.txt`, "utf8"))
  .split("\n").map((word) => word.trim().toUpperCase()).filter((word) => /^[A-Z]{2,}$/.test(word));
await writeFile(`${out}/words.txt`, words.join("\n"));
console.log(`Atreides demo: engine.js and ${words.length.toLocaleString("en-US")} words`);
