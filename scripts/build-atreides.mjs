// Builds the Atreides demo from the vendor/atreides submodule: the bot's own code, bundled for the browser,
// and the game's word list without its offensive words. Both land in public/demos/atreides/, which git ignores.
import { cuss } from "cuss";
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
// The bots spell words on screen, so the slurs and obscenities in the game's list are left out. A word goes if cuss lists
// it, with or without an ending, or if it has one of the surest ones inside it. MISSED holds what cuss doesn't list.
const MISSED = ["badass", "bimbo", "bitch", "coolie", "cretin", "cripple", "dildo", "gaijin", "gips", "harlot", "hunkie", "jew", "masturb", "mongol", "nitchie", "nympho", "octoroon", "papis", "pissant", "poove", "poper", "popish", "porn", "quadroon", "sheen", "shicksa", "shit", "smartass", "spastic", "spaz", "spook", "strumpet", "wench", "wiseass"];
const ENDINGS = ["", "s", "es", "ed", "er", "ers", "ing", "ings", "y", "ish", "ism", "ist", "ists"];
const listed = (sureness) => Object.keys(cuss).filter((word) => cuss[word] >= sureness && /^[a-z]+$/.test(word));
const offensive = new Set(listed(1).flatMap((word) => ENDINGS.flatMap((ending) =>
  [word, word + word.at(-1), word.replace(/[ey]$/, ""), word.replace(/y$/, "i")].map((stem) => stem + ending))));
const inside = new RegExp([...listed(2).filter((word) => word.length > 3), ...MISSED].join("|"));
const words = (await readFile(`${vendor}/spacetimedb/wordlist.txt`, "utf8"))
  .split("\n").map((word) => word.trim().toLowerCase())
  .filter((word) => /^[a-z]{2,}$/.test(word) && !offensive.has(word) && !inside.test(word))
  .map((word) => word.toUpperCase());
await writeFile(`${out}/words.txt`, words.join("\n"));
console.log(`Atreides demo: engine.js and ${words.length.toLocaleString("en-US")} words`);
