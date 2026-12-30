// Browser stand-in for node:fs. Atreides reads one committed table at startup, letter_prior.json;
// everything else it looks for is optional and absent, as on a fresh clone.
import prior from "../../../vendor/atreides/atreides/src/precomputed/letter_prior.json";
const files = { "letter_prior.json": JSON.stringify(prior) };
const find = (p) => Object.keys(files).find((k) => String(p).replace(/\\/g, "/").endsWith("/" + k) || String(p) === k);
export function existsSync(p) { return !!find(p); }
export function readFileSync(p) { const k = find(p); if (!k) throw new Error("no file in the browser: " + p); return files[k]; }
const fs = { existsSync, readFileSync };
export default fs;
