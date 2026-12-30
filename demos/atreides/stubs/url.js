export function fileURLToPath(u) { return String(u || "/").replace(/^file:\/\//, ""); }
const url = { fileURLToPath };
export default url;
