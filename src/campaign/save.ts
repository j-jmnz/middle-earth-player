// Rules: ltp.campaign-log, rr.campaign-log (data/rules/entries.json). A save is one playthrough: its log, and the open
// scenario as the seed and the intents sent, never the table.
import { z } from "zod";

import { ALLY_LINES, BELDIS_BOXES } from "../catalog/ally-lines.ts";
import { CAMPAIGN_ENDS } from "../catalog/campaign-record.ts";
import { DIFFICULTIES, startingResourcesSchema, type Difficulty, type StartingResources } from "../catalog/scenario-data.ts";
import type { PlayerIntent } from "../rules/core/intents.ts";

import { continuedLog } from "./continue.ts";
import { emptyLog, MARSHES_CHOICES, type CampaignLog, type PoolCard } from "./log.ts";
import type { ActiveScenario } from "./replay.ts";
import { MODE_CARDS, type ModeCard } from "./xp.ts";

export const FELLOWSHIP_ID = "fellowship-of-the-ring";

const poolCardSchema = z.strictObject({
  code: z.string(),
  back: z.enum(["player", "encounter"]),
  burdenSet: z.string().nullable(),
  attachedTo: z.string().nullable(),
  seat: z.number().int().nullable(),
  perPlayer: z.boolean().optional(),
  // A card shuffled into its player's deck after the starting hand (Recurring Nightmare, 11197:B:1; Misplaced Trust, 12184:B:3), and the number of the copy when a code has several (PoolCard in log.ts).
  afterHand: z.literal(true).optional(),
  copy: z.number().int().optional(),
});

const seatLists = z.array(z.array(z.string()));

export const campaignLogSchema = z.strictObject({
  heroesBySeat: seatLists,
  fallenHeroesBySeat: seatLists,
  threatPenalty: z.number().int(),
  campaignPool: z.array(poolCardSchema),
  captives: z.array(z.strictObject({ seat: z.number().int(), hero: z.string() })),
  completed: z.array(z.string()),
  earned: z.record(z.string(), z.array(z.string())).default({}),
  scenarios: z.record(z.string(), z.strictObject({ rounds: z.number().int(), victoryPoints: z.number().int(), score: z.number().int() })),
  score: z.number().int(),
  notes: z.string(),
  // The structured campaign facts (phase 28). A log saved before them reads with these defaults.
  prisoner: z.string().nullable().default(null),
  usedOnce: z.array(z.string()).default([]),
  counters: z.record(z.string(), z.number().int()).default({}),
  carryOver: z.array(poolCardSchema).default([]),
  carryIn: z.array(poolCardSchema).default([]),
  carriedFrom: z.string().optional(),
  continuedFrom: z.string().optional(),
  // Dream-chaser's XP and Hard/Expert choices (phase 38). A log saved before them reads with these defaults.
  xpGained: z.record(z.string(), z.number().int().nonnegative()).default({}),
  marks: z.record(z.string(), z.number().int().nonnegative()).default({}),
  modes: z.record(z.string(), z.enum(MODE_CARDS)).default({}),
  modeDefault: z.enum(MODE_CARDS).nullable().default(null),
  // The Ered Mithrin Campaign Log (phase 50, emce.campaign-log). A log saved before it reads with these defaults.
  treasures: z.array(z.string()).default([]),
  allyLines: z.array(z.enum(ALLY_LINES)).default([]),
  beldisUses: z.array(z.number().int().min(0).max(BELDIS_BOXES)).default([]),
  encounterPool: z.record(z.string(), z.number().int().positive()).default({}),
  // The Two Towers Campaign Log (docs/scenarios/the-two-towers.md, The Two Towers). A log saved before it reads with these defaults.
  threatPenaltyBySeat: z.array(z.number().int().min(0)).default([]),
  marshesChoice: z.array(z.enum(MARSHES_CHOICES).nullable()).default([]),
  blackGate: z.record(z.string(), z.number().int().positive()).default({}),
  scoreBase: z.number().int().default(0),
  scoreBaseCampaigns: z.array(z.string()).default([]),
  // The Return of the King's notes (docs/scenarios/the-return-of-the-king.md, The Return of the King). A log saved before them reads with these defaults.
  corsairFleet: z.number().int().min(0).nullable().default(null),
  blackGateTokens: z.number().int().min(0).nullable().default(null),
  campaignEnd: z.enum(CAMPAIGN_ENDS).nullable().default(null),
  // Angmar Awakened's Damage Tracking (docs/scenarios/angmar-awakened.md, Angmar Awakened). A log saved before it reads with these defaults.
  protectDamage: z.number().int().min(0).nullable().default(null),
  heroDamage: z.record(z.string(), z.number().int().positive()).default({}),
  determined: z.array(z.string()).default([]),
  stolenCards: seatLists.default([]),
  // The heroes each seat plays in place of one its saved deck holds (hero-swaps.ts). Absent for none.
  heroSwaps: z.array(z.strictObject({ seat: z.number().int().min(0), out: z.string(), in: z.string() })).optional(),
});

// The intents are checked by the reducer when they are replayed: one it does not know is refused, and the open
// scenario is dropped. Here only the shape of the record is checked.
export const activeScenarioSchema = z.strictObject({
  engineVersion: z.number().int(),
  dataHash: z.number(),
  // The worldHash of what the game reads (world.ts), stamped when it is dealt. A game saved before it existed reads as null.
  world: z.number().nullable().default(null),
  seed: z.number().int(),
  intents: z.array(z.looseObject({ type: z.string() })),
  // The tableDigest after each intent (digest.ts); absent on a save written before it, and a list of another length reads as none.
  checks: z.array(z.number().int()).optional(),
  continued: z.literal(true).optional(),
  startedAt: z.number().optional(),
  activeMs: z.number().optional(),
  ended: z.strictObject({ at: z.number(), outcome: z.enum(["won", "lost"]) }).optional(),
});

// What the briefing chose, kept with the open scenario so a relaunch rebuilds the same start: the heroes and the cards
// of each deck as they were when the player dealt, so editing a deck later does not move a game in progress.
export type StoredLoadout = {
  scenarioId: string;
  difficulty: Difficulty;
  // `side`: the deck's side deck, one code per copy, where a contract finds its loot deck (src/catalog/loot.ts) and the setup finds the
  // cards with the Encounter keyword it sets aside (src/campaign/briefing.ts, loadoutOf). Absent for none,
  // and on a save written before side decks. `minimum`: the deck's least number of cards when the briefing dealt it under 50 (BriefingSeat).
  // `mirrorLog`: the boons the seat's player has earned in The Mirror of Galadriel, one code for each copy, for each Villain objective code (the player keeps one log for each Villain, alep.the-mirror-of-galadriel-mirror-log); absent for none and on a save written before it.
  // `masterBurglar`: the hero the seat's player attached Master Burglar to at the Setup (503071:A:2, the player states the win it needs); absent for none and on a save written before it.
  seats: { deckId: string | null; heroes: string[]; deck: string[]; side?: string[] | undefined; minimum?: number | undefined; masterBurglar?: string | undefined; mirrorLog?: Record<string, string[]> | undefined }[];
  ringBearer: string | null;
  choices: string[];
  acceptPenalty: boolean;
  // The Hard/Expert Mode card the briefing chose (dcce.hard-expert); absent for none and in a campaign without one.
  modeCard?: ModeCard | undefined;
  // The boons each seat left out of its deck (pool-cards/boon-choices.ts keys). A new deal always carries it; a loadout stored before boons could be
  // left out has none, and replays as it was dealt (ChecklistInput `legacyPool`). `engine`: the engine version the deal was made on (session.ts, deal);
  // absent before it was stored (ChecklistInput `legacyBoonDeal`).
  pool?: { leftOut: string[]; engine?: number | undefined } | undefined;
  // The resources each hero was dealt with (the starting resources house rule); absent is the difficulty's printed number, and on a save written before it.
  startingResources?: StartingResources | undefined;
};

// What any deal keeps, campaign or standalone: the scenario, the difficulty, each seat's deck and the Ring-bearer slot.
export const dealtLoadoutSchema = z.strictObject({
  scenarioId: z.string(),
  difficulty: z.enum(DIFFICULTIES),
  seats: z.array(z.strictObject({ deckId: z.string().nullable(), heroes: z.array(z.string()), deck: z.array(z.string()), side: z.array(z.string()).optional(), minimum: z.number().int().nonnegative().optional(), masterBurglar: z.string().optional(), mirrorLog: z.record(z.string(), z.array(z.string())).optional() })),
  ringBearer: z.string().nullable(),
  startingResources: startingResourcesSchema.optional(),
});

// A campaign deal adds the answers to the campaign card's Setup choices and the accepted penalty.
export const storedLoadoutSchema = dealtLoadoutSchema.extend({
  choices: z.array(z.string()),
  acceptPenalty: z.boolean(),
  modeCard: z.enum(MODE_CARDS).optional(),
  pool: z.strictObject({ leftOut: z.array(z.string()), engine: z.number().int().optional() }).optional(),
});

export type Save = {
  id: string;
  campaignId: string;
  seatCount: 1 | 2;
  log: CampaignLog;
  active: ActiveScenario | null;
  loadout: StoredLoadout | null;
};

// What a new save may start with. `carried` is the carry-over of a finished save (carry-over.ts): the cards its first checklist takes into the
// pool. A copy for each player becomes one entry for each of this save's seats, whatever the finished save had. `carriedFrom` is the finished
// save's id. `modeDefault` is the Hard/Expert Mode card the campaign setup offers each briefing first (Dream-chaser).
// `continued` is a finished save of the box before this one in the saga (continue.ts): the new save takes its log columns and its seat count, a log being per seat.
export type NewSaveOptions = { carried?: readonly PoolCard[]; carriedFrom?: string | null; modeDefault?: ModeCard | null; continued?: Pick<Save, "id" | "campaignId" | "seatCount" | "log"> | null };

// A new save starts on a blank log (the Dark of Mirkwood mini campaign included).
export function newSave(id: string, campaignId: string, seatCount: 1 | 2, options: NewSaveOptions = {}): Save {
  const { carried = [], carriedFrom = null, modeDefault = null, continued = null } = options;
  const seats = continued ? continued.seatCount : seatCount;
  const carryIn = carried.flatMap((card) => (card.perPlayer ? Array.from({ length: seats }, (_, seat) => ({ ...card, seat })) : [card]));
  // The two marks are separate: a save may continue one finished save and take another's carry-over.
  const start = { ...(continued ? continuedLog(continued) : emptyLog(seats)), ...(carriedFrom ? { carriedFrom } : {}) };
  return { id, campaignId, seatCount: seats, log: { ...start, carryIn, modeDefault }, active: null, loadout: null };
}

export function parseSeatCount(value: number): 1 | 2 {
  if (value === 1 || value === 2) return value;
  throw new Error(`A save has one or two seats, not ${value}`);
}

export function parseLog(value: unknown): CampaignLog {
  return campaignLogSchema.parse(value);
}

export function parseActive(value: unknown): ActiveScenario | null {
  if (value == null) return null;
  const parsed = activeScenarioSchema.parse(value);
  // The record's intents are the reducer's own, written by recordIntent.
  return { ...parsed, intents: parsed.intents as unknown as PlayerIntent[] };
}

export function parseLoadout(value: unknown): StoredLoadout | null {
  return value == null ? null : storedLoadoutSchema.parse(value);
}
