// Builds the Atreides demo from the vendor/atreides submodule: the bot's own code, bundled for the browser,
// and the game's word list without its offensive words. Both land in public/demos/atreides/, which git ignores.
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
// The bots spell words on screen and suggest them to the visitor, so the slurs and obscenities in the game's list are
// left out: anything with an INSIDE part, anything that begins like START, and the WHOLE words, with or without an s.
const INSIDE = `
  arsehole asshole bastard bitch blowjob cocksuck cunnilin cunt dildo faggot fellat foreskin fuck gangbang goddam
  gollywog golliwog homosex masturb mongol nigg nympho octoroon orgasm orgastic pedophil pimpmob porn quadroon
  sadomaso shit(?!ake|tah|tim) slave slut superpimp whor[ei]`;
const START = `
  abortion areola ass(?:es)?$ badass ballsy bimbo bohunk boner boob(?!oo) brothel bugger bunghole chink clitor cocain
  coitus cool(?:y|ie) coon copulat crapp crapul cretin cripple dagoe?s?$ dark(?:y|ey|ie) defecat dingleb dyke ejac
  excrement faeces fag(?!in) fart(?!h) fatso feces fetish fornicat genital gip[ps] gook goy gringo
  gyp(?:$|s$|p|sy|si[en]) harlot heroin(?!e) herpes hillbill homicid homoero honk(?:y|ey|ie) hooker hooters
  horn(?:y|ie) hunkies?$ huss(?:y|ies) hymens?$ incest intercourse jackass jigaboo jihad jism kaffir kafir kike kraut
  lez libido lynch(?!p) marijuana molest moron motherf mulatto murder narcotic nazi negroi negroph nigr nipple nitchie
  nook(?:y|ie) nud(?:e|es|ie|ies|is.*)$ oldsquaw org(?:y|ies) pans(?:y|ies) panties? papis pecker pederast peepshow
  penile penis perv(?:s?$|ert) pic(?:k?)aninn pimp(?:$|s|ed|ing) piss pomm(?:y|ie) poof poop poove pope(?:ry|ries)
  popish prostitut pub(?:es|ic)$ puss(?!l) queer racis rap(?:e|es|ed|er|ers|ing|ists?)$ rectums?$ redleg redneck
  redskin retard(?!an) rimming sadis sambo satanis scrotum semens?$ sex(?:$|e[ds]|i|less|o|p|ual|y) shagg(?:ed|ing$)
  shat$ sheen(?:y|ey|ie) shi(?:c?k)s[ae] shylock siss(?:y|ie) slimeball smartass smutt sodom spastic spaz sperms?$
  spi(?:c|ck|k)s?$ spook(?:s|ed|ing)?$ spunk squaw(?!k) strumpet suck(?:s|ed|er|ers|ing)?$ suicid swastik syphil
  terroris testicle tortur transvest turds?$ twat vagina vibrator vomit vulva wank weewee welcher wench wetback
  whit(?:y|eys?|ies)$ wiseass wogs?$ wops?$ wuss yids?$`;
const WHOLE = `
  abo anal anally anus anuses arse babe boche bollock bondage cock cocking commie condom crap cum cummer dick dicked
  dicking dicky dong enema erection eros fisting gaijin haole hebe ho hoer hoes homo jew jewed jewing jewfish
  jewfishes mick pee peed peeing poon prick pud puke puked puking scum shag smut teat tit tittie titties titty wab`;
const any = (parts) => parts.trim().split(/\s+/).join("|");
const offensive = new RegExp(`${any(INSIDE)}|^(?:${any(START)})|^(?:${any(WHOLE)})s?$`);
const words = (await readFile(`${vendor}/spacetimedb/wordlist.txt`, "utf8"))
  .split("\n").map((word) => word.trim().toLowerCase())
  .filter((word) => /^[a-z]{2,}$/.test(word) && !offensive.test(word))
  .map((word) => word.toUpperCase());
await writeFile(`${out}/words.txt`, words.join("\n"));
console.log(`Atreides demo: engine.js and ${words.length.toLocaleString("en-US")} words`);
