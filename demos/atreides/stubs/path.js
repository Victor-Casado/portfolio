export function join(...a) { return a.filter((s) => s !== undefined && s !== "").join("/").replace(/\/+/g, "/"); }
export function dirname(p) { const s = String(p).split("/"); s.pop(); return s.join("/") || "."; }
const path = { join, dirname };
export default path;
