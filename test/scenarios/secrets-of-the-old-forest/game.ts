import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalIntents, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { LoadoutSeat } from "../../../src/campaign/loadout.ts";
import { definePrinted } from "../../../src/rules/core/printed.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { attackAllTogether, chooseFirstOrLast, commitAllBut, engageUpTo, policyIntent, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("fell-summer");
const old = loadAnyScenario("secrets-of-the-old-forest");

// Test helper. A whole standalone game of Secrets of the Old Forest played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players travel to the first location they may and
// quest with everyone, so a location is engaged only when the scenario puts it there. A golden that hunts engages one location a player and attacks it; a golden with allies deals the stand-in ally, which Old Man Willow can hold.
export const OLD_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack; "steady": strong attackers that quest slowly.
export type OldDecks = "strong" | "weak" | "brittle" | "steady";

/** The stand-in ally: free, 1 Willpower. Only a golden with `allies` deals it. */
export const OLD_ALLY = "ally";

/** The stand-in heroes and filler deck; with `allies`, a third of each deck is the stand-in ally. */
export const oldLoadout = (seatCount: 1 | 2, allies = false): LoadoutSeat[] => fillerLoadout(seatCount).map((seat) => (allies ? { ...seat, deck: seat.deck.map((code, index) => (index % 3 === 0 ? OLD_ALLY : code)) } : seat));

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export async function oldWorld(decks: OldDecks = "strong") {
  const world = await game.world(decks);
  world.cards.set(OLD_ALLY, definePrinted({ code: OLD_ALLY, name: OLD_ALLY, type: "ally", sphere: "neutral", cost: 0, willpower: 1, attack: 1, defense: 1, health: 2 }));
  return world;
}
export const oldStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type OldPolicy = {
  // Each player keeps one hero home, engages one location and attacks it with every ready character.
  hunt: boolean;
  // Each player plays the stand-in ally when the hand holds one.
  allies: boolean;
};
export const DEFAULT_POLICY: OldPolicy = { hunt: false, allies: false };

const playAlly: Rule = (state, ctx) => {
  if (state.mode !== "planning" || state.window?.kind !== "pass") return null;
  const found = legalIntents(state, ctx).find((intent) => intent.type === "PlayCard" && state.cards[intent.cardId]?.code === OLD_ALLY);
  return found?.type === "PlayCard" ? { type: "PlayCard", cardId: found.cardId, payments: [] } : null;
};

// The policy (test/harness/policy-kit.ts): the ally and the hunt the golden asks for, else the first option of a choice; then the auto-player's answer with OLD_POLICY.
function rules(policy: OldPolicy): Policy {
  const hunt = policy.hunt ? [engageUpTo(1), commitAllBut(1), undefendedLeastDamaged(), attackAllTogether()] : [];
  return [chooseFirstOrLast("first"), ...(policy.allies ? [playAlly] : []), ...hunt];
}

// Every intent is one the reducer listed.
export function oldIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: OldPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), OLD_POLICY, state, ctx, memory);
}

export type OldGame = PlayedGame;

// The goldens (src/campaign/scenarios/secrets-of-the-old-forest/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card. The play keeps its trail for the golden suite's checks.
export type OldGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: OldDecks; outcome: "won" | "lost"; policy?: Partial<OldPolicy>; lossReason?: string };

// The games (under 700 intents in all, .claude/rules/code-standards.md, Test cost). The wins are true solo and two-handed: by travel alone, with locations attacked, with a slow quest, and with Old Man Willow holding allies that come
// back. The losses are the two ways of every scenario (threat 50, every hero destroyed); no card of the scenario prints a way to lose. The scenario has no Nightmare deck.
export const OLD_GOLDENS: readonly OldGolden[] = [
  { name: "solo win: by travel", seatCount: 1, seed: 1, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "solo win: a slow quest and attacked locations", seatCount: 1, seed: 9, difficulty: "Normal", decks: "steady", outcome: "won", policy: { hunt: true } },
  { name: "solo win: Old Man Willow gives the ally back", seatCount: 1, seed: 15, difficulty: "Normal", decks: "strong", outcome: "won", policy: { hunt: true, allies: true } },
  { name: "two-handed win: attacked locations and held allies", seatCount: 2, seed: 7, difficulty: "Normal", decks: "strong", outcome: "won", policy: { hunt: true, allies: true } },
  { name: "solo loss: threat 50", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "solo loss: every hero destroyed at the Heart of the Forest", seatCount: 1, seed: 4, difficulty: "Normal", decks: "brittle", outcome: "lost", policy: { hunt: true }, lossReason: "No seats remain" },
  { name: "two-handed loss: every hero destroyed", seatCount: 2, seed: 2, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<OldDecks, OldPolicy>({
  campaign: cycle,
  scenario: old,
  stats: HERO_STATS,
  codes: [...old.cards.map((card) => card.code)],
  intent: oldIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: OldGolden, ctx: ReduceContext): OldGame => game.playGolden(golden, ctx, { loadout: oldLoadout(golden.seatCount, golden.policy?.allies ?? false), trail: true });
