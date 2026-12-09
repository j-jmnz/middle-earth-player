// Rules: alep.clues, alep.hard-mode-the-glittering-caves (data/rules/entries.json); ledger line 304142:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Clues and the Clue deck). The Clue deck of the Setup, after the map:
// 1. the 12 Search for the Horn cards are shuffled; the top 2 for each player (hard mode: the top 10) name caves that get a token; when every one of those caves lies in the left half (columns 1 and 2) the step is repeated, the 12 shuffled again.
// 2. the bottom card is removed from the game, unseen (the cave it names is where Helm's Horn is). 3. The 11 left are shuffled and 1 is attached facedown to each cave with a token. 4. A damage token goes on each cave the rest name, and the rest are
// shuffled into the encounter deck. Nobody looks at a card: the engine acts, and the table shows only the damage tokens and the clue markers. The clue deck is a list in this function, not a zone.
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { shuffleIds } from "../../../core/seed.ts";
import { heldAmount, updateCard, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { shuffleEncounterDeck } from "../../../interpret/verbs.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { inLeftHalf } from "./map.ts";

/** The cards looked at for each player in step 1 (the icon "2[player]"), and the cards looked at in hard mode. */
export const LOOKED_PER_PLAYER = 2;
export const LOOKED_HARD = 10;

// The Search for the Horn cards: the set-aside cards that print a cave on their corner.
function clueCards(state: ScenarioState, ctx: ReduceContext): string[] {
  return Object.values(state.cards).filter((card) => card.zone === "setAside" && printedOf(ctx.cards, card.code).keywords.clueCave != null).map((card) => card.id);
}

/** SetUpClues: steps 1 to 4 of the Clue deck (alep.clues). Needs the map laid out by SetUpCavesMap; nothing happens without it. */
export function setUpClues(state: ScenarioState, _focus: Focus, ctx: ReduceContext, _steps: EngineStep[]): ScenarioState {
  const caves = state.caves;
  const clues = clueCards(state, ctx);
  if (!caves || clues.length === 0) return state;
  const caveOfCode = new Map(caves.cells.map((id) => [state.cards[id]?.code ?? "", id]));
  const named = (clue: string): string => caveOfCode.get(printedOf(ctx.cards, state.cards[clue]?.code ?? "").keywords.clueCave ?? "") ?? "";
  const looked = heldAmount(state, "table", "cavesHardMode") > 0 ? LOOKED_HARD : LOOKED_PER_PLAYER * state.seatCount;
  let deck: string[] = [];
  let cursor = state.seedCursor;
  // Step 1, repeated while every cave named lies in the left half. The deck always holds at least one cave in the right half after enough tries, so the loop ends.
  for (let guard = 0; guard < 500; guard += 1) {
    const shuffled = shuffleIds(clues, state.seed, cursor);
    deck = shuffled.ids;
    cursor = shuffled.cursor;
    if (deck.slice(0, looked).some((clue) => !inLeftHalf(caves, named(clue)))) break;
  }
  const marked = deck.slice(0, looked).map(named);
  // Step 2: the bottom card leaves the game unseen.
  const bottom = deck.at(-1);
  let next: ScenarioState = { ...state, seedCursor: cursor };
  if (bottom) next = moveCard(next, bottom, { zone: "removed" });
  // Step 3: the 11 left are shuffled and one is attached facedown to each marked cave.
  const rest = shuffleIds(deck.slice(0, -1), next.seed, next.seedCursor);
  next = { ...next, seedCursor: rest.cursor };
  marked.forEach((cave, at) => {
    const clue = rest.ids[at];
    if (clue) next = updateCard(moveCard(next, clue, { zone: "under", locationId: cave }), clue, { face: "down" });
  });
  // Step 4: a damage token on each cave the others name, and those cards are shuffled into the encounter deck.
  for (const clue of rest.ids.slice(marked.length)) {
    const cave = named(clue);
    const held = next.cards[cave];
    if (held) next = updateCard(next, cave, { damage: held.damage + 1 });
    next = updateCard(moveCard(next, clue, { zone: "encounterDeck" }), clue, { face: "down" });
  }
  return shuffleEncounterDeck(next);
}
