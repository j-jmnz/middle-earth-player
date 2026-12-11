// Rules: rr.keywords, rr.action, rr.response, rr.forced, rr.triggered-ability, rr.shadow-effects, rr.travel, rr.setup, rr.surge, rr.sentinel, rr.ranged, rr.restricted,
// rr.immune, rr.permanent, rr.doomed-x, rr.guarded, mec109.archery, mec109.peril, mec109.indestructible, mec109.toughness, mec109.hide-x, mec113.dire, mec113.phantom,
// ats.underworld, ats.prowl, dwd.ambush, dwd.regenerate, dwd.locate-test, dcce.sailing, dcce.boarding, dcce.uncharted, dcce.aflame, dcce.grapple, hon.battle, hon.siege, trg.secrecy, bts.valour, alep.devoted, alep.vast, alep.looter-x, alep.steeds, alep.frostbite (data/rules/entries.json).
//
// Which rule span explains a keyword or a timing word in the table's card preview. Candidates are rule ids; the book of the open scenario's
// own wording wins, then the Rules Reference, then Learn to Play (`pickRule`). Pure: the screen turns the id into text (screens/rules/glossary.ts).
import { ruleDoc } from "./ledger.ts";

export type KeywordKey =
  | "surge" | "peril" | "indestructible" | "cannotLeave" | "permanent" | "sentinel" | "ranged" | "restricted" | "battle" | "siege" | "immune" | "sailing" | "uncharted"
  | "phantom" | "dire" | "spectral" | "pass" | "ambush" | "hide" | "doomed" | "regenerate" | "archery" | "toughness" | "secrecy" | "boarding" | "aflame" | "grapple" | "burn" | "pillage" | "massive" | "underworld" | "prowl" | "villagers" | "devoted" | "vast" | "looter" | "steeds" | "frostbite";

/** `word` is the keyword as printed, without its value; `rules` are the span ids that define it, most specific book first. `text`: a keyword no rules span defines (Burn X) says its definition itself, with the source it comes from. */
export type RuleWord = { word: string; rules: readonly string[]; text?: { paragraphs: readonly string[]; source: string } };

/** The id of a chip whose rule is a keyword's own `text` (`local:burn`), not a span of data/rules. */
export const LOCAL_RULE = "local:";

// In the order a card's keywords are listed (the engine's EMPTY_KEYWORDS order).
export const KEYWORD_RULES: Readonly<Record<KeywordKey, RuleWord>> = {
  hide: { word: "Hide", rules: ["mec109.hide-x"] },
  surge: { word: "Surge", rules: ["rr.surge", "ltp.surge"] },
  doomed: { word: "Doomed", rules: ["rr.doomed-x", "ltp.doomed-x"] },
  regenerate: { word: "Regenerate", rules: ["dwd.regenerate"] },
  peril: { word: "Peril", rules: ["mec109.peril", "mec112.peril", "mec113.peril"] },
  archery: { word: "Archery", rules: ["mec109.archery", "mec112.archery", "mec113.archery", "dcce.archery", "hon.archery"] },
  toughness: { word: "Toughness", rules: ["mec109.toughness", "mec112.toughness"] },
  indestructible: { word: "Indestructible", rules: ["mec109.indestructible", "mec112.indestructible", "mec108.indestructible", "emce.indestructible", "dcce.indestructible"] },
  // A card whose own text says it cannot leave play (Chief Turch, 08014:A:1): the engine holds it indestructible too, but the card prints no such keyword, so the chip says the printed words.
  cannotLeave: { word: "Cannot leave play", rules: ["rr.cannot"] },
  immune: { word: "Immune to player card effects", rules: ["mec109.immune-to-player-card-effects", "mec112.immune-to-player-card-effects", "mec113.immune-to-player-card-effects", "mec108.immune", "emce.immune", "dcce.immune", "rr.immune"] },
  permanent: { word: "Permanent", rules: ["rr.permanent", "mec109.permanent", "mec112.permanent", "ltp.permanent"] },
  sentinel: { word: "Sentinel", rules: ["rr.sentinel"] },
  ranged: { word: "Ranged", rules: ["rr.ranged", "ltp.ranged"] },
  restricted: { word: "Restricted", rules: ["rr.restricted", "ltp.restricted"] },
  battle: { word: "Battle", rules: ["mec108.battle", "hon.battle"] },
  siege: { word: "Siege", rules: ["hon.siege"] },
  secrecy: { word: "Secrecy", rules: ["trg.secrecy"] },
  sailing: { word: "Sailing", rules: ["dcce.sailing"] },
  boarding: { word: "Boarding", rules: ["dcce.boarding"] },
  uncharted: { word: "Uncharted", rules: ["dcce.uncharted"] },
  aflame: { word: "Aflame", rules: ["dcce.aflame"] },
  grapple: { word: "Grapple", rules: ["dcce.grapple"] },
  // Underworld X (The Steward's Fear): a keyword the scenario's rules span defines (ats.underworld); the card's records carry it, so the chip reads its value from them (cards/card-keywords.ts).
  underworld: { word: "Underworld", rules: ["ats.underworld"] },
  // Prowl X (The Drúadan Forest): a keyword the scenario's rules span defines (ats.prowl); the card's own record carries it, so the chip reads its value from the record (cards/card-keywords.ts).
  prowl: { word: "Prowl", rules: ["ats.prowl"] },
  // Villagers X (Encounter at Amon Dîn): a keyword the scenario's rules span defines (ats.villagers); the card's own record carries it, so the chip reads its value from the record (cards/card-keywords.ts).
  villagers: { word: "Villagers", rules: ["ats.villagers"] },
  // Burn X (The Battle of Lake-town): printed on no rules span; the Quest Companion defines it (docs/scenarios/standalone-scenarios/the-battle-of-lake-town.md, The Battle of Lake-town, Burn X).
  burn: {
    word: "Burn",
    rules: [],
    text: {
      paragraphs: [
        "Burn X: when a card says to resolve all burn damage, add up the Burn X of every location in play, in the staging area or active. Each player in turn, from the first player, may exhaust any number of ready characters he controls and assign any amount of that damage to them, each up to its remaining hit points. The damage nobody takes is placed on Lake-town.",
      ],
      source: "Quest Companion (community source)",
    },
  },
  // Pillage X and Massive (The Hunt for the Dreadnaught): the Dream-chaser rules span none of them; the box rulebook defines them (docs/scenarios/standalone-scenarios/the-hunt-for-the-dreadnaught.md, The Hunt for the Dreadnaught, readings 17 and 21).
  pillage: {
    word: "Pillage",
    rules: [],
    text: {
      paragraphs: ["Pillage X: after an attack by an enemy with Pillage X has resolved, defended or not, the attacked player discards the top X cards of their deck, one at a time (all of them when fewer remain). An attack that was canceled makes none."],
      source: "RulesPal transcription of the box rulebook (community source)",
    },
  },
  massive: {
    word: "Massive",
    rules: [],
    text: {
      paragraphs: ["Massive: the enemy stays in the staging area and is engaged with every player at once. Every player may attack it, no engagement check engages it, and in the combat phase it attacks each player in turn, once each, with a shadow card dealt for each attack."],
      source: "RulesPal transcription of the box rulebook (community source)",
    },
  },
  // Spectral (The Stone of Erech): from RulesPal's transcription of the scenario's rulesheet, which data/rules does not hold (docs/scenarios/standalone-scenarios/the-stone-of-erech.md, The Stone of Erech, Spectral).
  spectral: {
    word: "Spectral",
    rules: [],
    text: {
      paragraphs: [
        "Spectral: characters attacking a Spectral enemy must use their Willpower instead of their Attack to determine their attack strength. The enemy's Defense is still subtracted. Damage that is not an attack (a card effect) is not changed.",
      ],
      source: "RulesPal transcription (community source)",
    },
  },
  phantom: { word: "Phantom", rules: ["mec113.phantom"] },
  dire: { word: "Dire", rules: ["mec113.dire"] },
  pass: { word: "PASS", rules: ["dwd.locate-test"] },
  ambush: { word: "Ambush", rules: ["dwd.ambush"] },
  // A Long-extended Party's rules sheet for the Children of Eorl box (docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary).
  devoted: { word: "Devoted", rules: ["alep.devoted"] },
  vast: { word: "Vast", rules: ["alep.vast"] },
  looter: { word: "Looter", rules: ["alep.looter-x"] },
  steeds: { word: "Steeds", rules: ["alep.steeds"] },
  frostbite: { word: "Frostbite", rules: ["alep.frostbite"] },
};

export type TimingKey = "action" | "response" | "forced" | "whenRevealed" | "shadow" | "travel" | "setup" | "valour";

export const TIMING_RULES: Readonly<Record<TimingKey, RuleWord>> = {
  action: { word: "Action", rules: ["rr.action"] },
  response: { word: "Response", rules: ["rr.response"] },
  forced: { word: "Forced", rules: ["rr.forced"] },
  whenRevealed: { word: "When Revealed", rules: ["rr.triggered-ability"] },
  shadow: { word: "Shadow", rules: ["rr.shadow-effects"] },
  travel: { word: "Travel", rules: ["rr.travel"] },
  setup: { word: "Setup", rules: ["rr.setup"] },
  valour: { word: "Valour", rules: ["bts.valour"] },
};

/**
 * The timing word a bold label opens ("Forced:", "Combat Action:", "Valour Response:"), or null for any other bold run. A phase-named
 * Action ("Planning Action:", "Quest Action:") is an Action; Valour Action and Valour Response are Valour.
 */
export function timingOf(label: string): TimingKey | null {
  const lower = label.trim().replace(/:$/, "").trim().toLowerCase();
  if (/^valour( action| response)?$/.test(lower)) return "valour";
  if (/^([a-z]+ )?action$/.test(lower)) return "action";
  switch (lower) {
    case "response": return "response";
    case "forced": return "forced";
    case "when revealed": return "whenRevealed";
    case "shadow": return "shadow";
    case "travel": return "travel";
    case "setup": return "setup";
    default: return null;
  }
}

/**
 * The candidate to show: the one from `ownDoc` (the open scenario's booklet), else the Rules Reference's, else Learn to Play's, else the
 * first listed. `docOf` reads a span's document (ledger.ts, ruleDoc).
 */
export function pickRule(candidates: readonly string[], ownDoc: string | null, docOf: (id: string) => string | null = ruleDoc): string | null {
  const docs = candidates.map((id) => docOf(id));
  for (const doc of [ownDoc, "rr", "learn-to-play"]) {
    if (doc == null) continue;
    const at = docs.indexOf(doc);
    if (at >= 0) return candidates[at] ?? null;
  }
  return candidates[0] ?? null;
}
