// A browser match of the hackathon's auction game: you, Atreides, and tougher versions of the server's three simulated bots.
// Rules follow spacetimedb/src/lib.rs: 98 tiles, 5-tile starting racks, 100 coins, sealed Vickrey auctions
// (winner pays the second bid, or 1 if alone), word reward = letter values × length multiplier, added to
// both score and balance. Atreides decides with its own code (strategy.ts, word_policy.ts), unchanged.
import { decideBid, chooseWord } from "../../vendor/atreides/atreides/src/strategy.js";
import { shouldSubmitWordNow, isFinalWordWindow } from "../../vendor/atreides/atreides/src/word_policy.js";
import { scoreWord } from "../../vendor/atreides/atreides/src/word_scoring.js";
import { CONFIG } from "../../vendor/atreides/atreides/src/config.js";

export type Kind = "human" | "atreides" | "Cheapskate" | "ValueBidder" | "Aggressive";
export interface Player { name: string; kind: Kind; balance: number; score: number; rack: Map<string, number>; words: { word: string; reward: number; round: number }[] }
export interface Bid { player: number; amount: number; seq: number; ms: number }
export interface Outcome { round: number; letter: string; bids: Bid[]; winner: number | null; paid: number; returned: boolean }
export interface WordEvent { player: number; word: string; reward: number; round: number; why: string }

const STARTING_BALANCE = 100, STARTING_RACK = 5, RESERVE = 1;
const BAG: Record<string, number> = { A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1 };
const VALUE: Record<string, number> = CONFIG.bidding.letterValues;

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// lib.rs decide_bid: the server's simulated bots
function simBid(kind: Kind, letter: string, balance: number): number {
  const v = VALUE[letter] ?? 0, vowel = "AEIOU".includes(letter);
  const bid = kind === "Cheapskate" ? Math.max(v - 1, 1) : kind === "ValueBidder" ? v : v + (vowel ? 4 : 2);
  return Math.max(0, Math.min(bid, balance));
}

// What makes each bot tougher: coins per point a letter adds to its best word, and how much of its even share of coins
// per remaining letter it spends on any letter. The gaps keep Cheapskate low and Aggressive high.
const TOUGH: Partial<Record<Kind, { perPoint: number; share: number }>> = {
  Cheapskate: { perPoint: 0.5, share: 0.3 },
  ValueBidder: { perPoint: 1.5, share: 0.6 },
  Aggressive: { perPoint: 1.8, share: 0.9 },
};
const WORTH_PLAYING = 16; // the smallest word a bot spells while there are letters left to win
const lettersOf = (w: string) => { let mask = 0; for (const c of w) mask |= 1 << (c.charCodeAt(0) - 65); return mask; };
// Every word of 3 to 12 letters, highest reward first, with the letters it uses, which rules most words out in one test.
let ranked: { word: string; reward: number; mask: number }[] | null = null;
const rankWords = (dictionary: string[]) => dictionary.filter(w => w.length >= 3 && w.length <= 12)
  .map(word => ({ word, reward: scoreWord(word), mask: lettersOf(word) })).sort((a, b) => b.reward - a.reward);

export function wordReward(word: string): number { return scoreWord(word); }
export const LETTER_VALUES = VALUE;

export function createMatch(dictionary: string[], opts: { seed: number; letters?: number; names?: Partial<Record<Kind, string>> }) {
  const R = rng(opts.seed);
  const dictSet = new Set(dictionary);
  // bag as counts, drawn like draw_letter: a random index over the letters in alphabetical order
  const bag = new Map(Object.entries(BAG));
  let bagTotal = 98;
  const draw = (): string | null => {
    if (bagTotal === 0) return null;
    let idx = Math.floor(R() * bagTotal);
    for (const L of [...bag.keys()].sort()) { const n = bag.get(L)!; if (idx < n) { bag.set(L, n - 1); bagTotal--; return L; } idx -= n; }
    return null;
  };
  const kinds: Kind[] = ["human", "atreides", "Cheapskate", "ValueBidder", "Aggressive"];
  const label: Record<Kind, string> = { human: "You", atreides: "Atreides", Cheapskate: "Cheapskate", ValueBidder: "Value Bidder", Aggressive: "Aggressive", ...(opts.names ?? {}) };
  const players: Player[] = kinds.map(k => ({ name: label[k], kind: k, balance: STARTING_BALANCE, score: 0, rack: new Map(), words: [] }));
  for (const p of players) for (let i = 0; i < STARTING_RACK; i++) { const L = draw()!; p.rack.set(L, (p.rack.get(L) ?? 0) + 1); }
  // A short match is the end of a full one: the bag keeps only the letters left to auction, and Atreides, which picks
  // its phase from the round number, sees the rounds those letters would have in a full match.
  const FULL_MATCH = bagTotal;
  if (opts.letters !== undefined) while (bagTotal > opts.letters) draw();
  const roundOffset = FULL_MATCH - bagTotal;

  let round = 0, seq = 0, letter: string | null = null, status: "running" | "ended" = "running", dry = 0;
  let bids: Bid[] = [];
  const outcomes: Outcome[] = [];
  const wordEvents: WordEvent[] = [];
  let finalDumpDone = false;

  const rackCopy = (p: Player) => new Map(p.rack);
  const canSpell = (rack: Map<string, number>, w: string) => { const need = new Map<string, number>(); for (const c of w) need.set(c, (need.get(c) ?? 0) + 1); for (const [c, n] of need) if ((rack.get(c) ?? 0) < n) return false; return true; };
  const matchView = () => ({ status: { tag: status === "running" ? "Running" : "Ended" }, currentAuctionId: letter ? BigInt(round) : null, bagTotal });
  const auctionView = () => (letter ? { id: BigInt(round), matchId: 1n, status: { tag: "Open" } } : null);

  function play(pi: number, word: string, why: string): { ok: boolean; reward?: number; error?: string } {
    const p = players[pi], w = word.toUpperCase();
    if (status !== "running" && pi !== 0) return { ok: false, error: "The match is over" }; // you can still spell what you hold, as the bots just did
    if (w.length < 2) return { ok: false, error: "Words need at least 2 letters" };
    if (!/^[A-Z]+$/.test(w)) return { ok: false, error: "Letters A to Z only" };
    if (!dictSet.has(w)) return { ok: false, error: `${w} is not in the word list` };
    if (!canSpell(p.rack, w)) return { ok: false, error: `Your rack can't spell ${w}` };
    for (const c of w) { const n = p.rack.get(c)! - 1; if (n) p.rack.set(c, n); else p.rack.delete(c); }
    const reward = scoreWord(w);
    p.balance += reward; p.score += reward; p.words.push({ word: w, reward, round });
    wordEvents.push({ player: pi, word: w, reward, round, why });
    return { ok: true, reward };
  }

  // Atreides: tryCashInBestWord from index.ts. The server opens the next auction in the step that closes one, so the
  // bot cashes in with that auction open and its letter already out of the bag.
  function atreidesCashIn(why: string) {
    const ai = 1, p = players[ai];
    const match = { ...matchView(), currentAuctionId: BigInt(round + 1), bagTotal: bagTotal - 1 };
    const auction = { id: BigInt(round + 1), matchId: 1n, status: { tag: "Open" } };
    for (let guard = 0; guard < 8; guard++) {
      const word = chooseWord({ myRack: rackCopy(p), dictionary });
      if (!word) return;
      if (!shouldSubmitWordNow(match, auction, scoreWord(word), p.balance, p.score)) return;
      play(ai, word, why);
    }
  }
  // Atreides: dumpRackIfFinal from index.ts
  function atreidesFinalDump() {
    if (finalDumpDone || !isFinalWordWindow(matchView(), auctionView())) return;
    finalDumpDone = true;
    const rem = rackCopy(players[1]);
    for (;;) {
      const word = chooseWord({ myRack: rem, dictionary });
      if (!word || !canSpell(rem, word)) break;
      for (const c of word) { const n = rem.get(c)! - 1; if (n) rem.set(c, n); else rem.delete(c); }
      play(1, word, "final dump");
    }
  }
  // The three bots bid at least what the server's would, pay more for a letter that improves their best word, and
  // hold their letters until they spell something worth playing. The server's own bots almost never won a letter.
  const words = ranked ??= rankWords(dictionary);
  function bestWord(rack: Map<string, number>) {
    let total = 0; for (const n of rack.values()) total += n;
    const mask = lettersOf([...rack.keys()].join(""));
    return words.find(x => !(x.mask & ~mask) && x.word.length <= total && canSpell(rack, x.word)) ?? null;
  }
  function botBid(p: Player, L: string): number {
    const held = p.rack.get(L) ?? 0;
    const gain = (bestWord(new Map(p.rack).set(L, held + 1))?.reward ?? 0) - (bestWord(p.rack)?.reward ?? 0);
    // Leftover coins are worth nothing, so a bot spends some on every letter, unless it holds two of it.
    const { perPoint, share } = TOUGH[p.kind]!, spare = held < 2 ? share * p.balance / (bagTotal + 1) : 0;
    return Math.min(p.balance, Math.max(simBid(p.kind, L, p.balance), Math.round(gain * perPoint + spare)));
  }
  function botWords(pi: number) {
    const p = players[pi];
    for (let b = bestWord(p.rack); b && (b.reward >= WORTH_PLAYING || bagTotal === 0); b = bestWord(p.rack)) play(pi, b.word, "worth playing");
  }

  function open(): { letter: string; round: number; decided: { player: number; amount: number; ms: number }[] } | null {
    if (after) afterClose();
    if (status !== "running") return null;
    const L = draw();
    if (!L) { status = "ended"; letter = null; return null; }
    letter = L; round++; bids = [];
    const decided: { player: number; amount: number; ms: number }[] = [];
    // the bots bid as the auction opens
    for (let pi = 2; pi < 5; pi++) { const a = botBid(players[pi], L); decided.push({ player: pi, amount: a, ms: 0 }); if (a > 0) bids.push({ player: pi, amount: a, seq: seq++, ms: 0 }); }
    atreidesFinalDump();
    const t0 = performance.now();
    const a = decideBid({ letter: L, myBalance: players[1].balance, myRack: rackCopy(players[1]), round: round + roundOffset, bagTotal, dictionary, useNoBidFloor: true, auctionType: "Vickrey", playerCount: 5 });
    const ms = performance.now() - t0;
    const amt = Math.max(0, Math.min(a, players[1].balance));
    decided.push({ player: 1, amount: amt, ms });
    if (amt > 0) bids.push({ player: 1, amount: amt, seq: seq++, ms });
    return { letter: L, round, decided };
  }
  function humanBid(amount: number, ms: number) {
    if (!letter) return;
    bids = bids.filter(b => b.player !== 0);
    const a = Math.floor(Math.max(0, Math.min(amount, players[0].balance)));
    if (a > 0) bids.push({ player: 0, amount: a, seq: seq++, ms });
  }
  function close(): Outcome | null {
    if (!letter) return null;
    const L = letter;
    const sorted = bids.filter(b => b.amount > 0).sort((a, b) => b.amount - a.amount || a.seq - b.seq);
    let winner: number | null = null, paid = 0, returned = false;
    if (sorted.length) { winner = sorted[0].player; paid = sorted[1] ? sorted[1].amount : Math.min(RESERVE, sorted[0].amount); }
    if (winner !== null && players[winner].balance >= paid) {
      players[winner].balance -= paid; players[winner].rack.set(L, (players[winner].rack.get(L) ?? 0) + 1); dry = 0;
    } else { winner = null; returned = true; bag.set(L, (bag.get(L) ?? 0) + 1); bagTotal++; dry++; }
    const o: Outcome = { round, letter: L, bids: sorted.map(b => ({ ...b })), winner, paid, returned };
    outcomes.push(o);
    letter = null;
    after = o;
    return o;
  }
  // The word plays that follow an auction, split from close() so a page can show the result first. Same order as before.
  let after: Outcome | null = null;
  function afterClose() {
    const o = after; after = null;
    if (!o) return;
    for (let pi = 2; pi < 5; pi++) botWords(pi);
    if (bagTotal === 0 || dry >= 6) status = "ended";
    if (o.winner === 1) atreidesCashIn("auction won");
  }
  atreidesCashIn("starting rack");
  return {
    players, outcomes, wordEvents, dictSet,
    get round() { return round; }, get bagTotal() { return bagTotal; }, get letter() { return letter; }, get status() { return status; },
    get bids() { return bids.map(b => ({ ...b })); },
    open, humanBid, close, afterClose, play: (word: string) => play(0, word, "you"), canSpell, scoreWord,
  };
}
