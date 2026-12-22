// Rules: rr.quest-cards-quest-deck, rr.quest-advancement, dcce.heading (data/rules/entries.json); ledger lines 11016:A:1, 11016:B:3, 11017:B:3.
//
// A quest whose stages say LookAtStages (Voyage Across Belegaer) advances in the order of its quest deck: the Setup puts the stage 2 cards in a random
// order (ShuffleStages), and the stage defeated moves the quest to the top stage of the deck, or, on-course (Sun), to one of the top two the first player
// looks at and chooses, the other going to the bottom. This is the quest-order half beside `branch` (quest/branch.ts): a quest that branches never
// holds a `look`, and a quest that holds one never branches.
import type { Effect } from "../../../catalog/boundary.ts";

import { shuffleIds } from "../../core/seed.ts";
import type { CardInstance, EffectData, FrameName, QueueItem, ScenarioState } from "../../core/state.ts";
import { printedOf, type PrintedCard } from "../../core/printed.ts";
import { moveCard } from "../../core/zones.ts";
import { lineSide, recordSide, withoutSideB } from "../dreamchaser/faces.ts";
import { effectById } from "../../windows/listen.ts";
import { headingIs } from "../sea/heading.ts";

/** The quest advances in the order of its quest deck: some stage of it names LookAtStages, or is a stage of a quest deck whose cards flip at the quest phase (FlipAtQuestPhase, Mount Gundabad). */
export function orderedQuest(state: Pick<ScenarioState, "stages">): boolean {
  return state.stages.some((stage) => stage.look != null || stage.deck === true || stage.ordered === true);
}

/** A quest deck of stage 2s with no stage 3 beside it: Mount Gundabad's, flipped at the quest phase (`deck`), or one the Setup shuffled under stage 1 (`ordered`, ShuffleStagesUnder). */
function stageDeck(state: Pick<ScenarioState, "stages">): boolean {
  return state.stages.some((stage) => stage.deck === true || stage.ordered === true);
}

/** The stage `code` is a stage 2 of Mount Gundabad's quest deck: it arrives with side A up and the quest has no stage 3 (emce.gundabad-quest-deck). */
export function deckStage(state: Pick<ScenarioState, "stages">, code: string): boolean {
  return state.stages.some((stage) => stage.code === code && stage.deck === true);
}

/**
 * The records of the current quest card that work now. A quest card shows side A until its side A text is done, then side B (ltp.quest-advancement: "players
 * follow the instructions presented on the stage A side of the card, and then flip the card to the stage B side"; rr.setup, step 7). So only the text printed
 * on side A works while the card shows side A, and while a Setup or When Revealed line printed on side A (or on both sides) is still resolving in a frame of the
 * card: the first stage during Setup, a stage as the quest advances to it, and a stage 2 of Mount Gundabad's quest deck from its reveal until the beginning of
 * the quest phase (emce.gundabad-quest-deck). Any other card keeps its records: a stage that shows side B keeps its side A text beside its side B. Every reader
 * of the current stage's records goes through here.
 */
export function unflippedStage(state: Pick<ScenarioState, "stack">, ctx: { effects: readonly Effect[] }, instance: Pick<CardInstance, "id" | "zone" | "face">, records: readonly Effect[]): readonly Effect[] {
  if (instance.zone !== "questStage") return records;
  const sideA = withoutSideB(records);
  if (sideA === records) return records;
  return instance.face === "A" || revealingSideA(state, ctx, instance.id) ? sideA : records;
}

/** Whether the card is a stage whose side B text does not work yet: it shows side A, or a Setup or When Revealed line of side A is resolving. */
export function stageHoldsSideA(state: Pick<ScenarioState, "stack">, ctx: { effects: readonly Effect[] }, instance: Pick<CardInstance, "id" | "zone" | "face">): boolean {
  return instance.zone === "questStage" && (instance.face === "A" || revealingSideA(state, ctx, instance.id));
}

// Whether a frame of the stage that resolves a Setup or When Revealed line printed on side A (or on both sides) is still on the stack. A frame that holds
// lines of both sides shows side A until its first side B instruction starts (`sideA`). A frame whose instructions are all done, with a Forced effect or a
// Response its last one triggered resolving above it, has finished its side A text: the card is flipped, and that effect sees side B (Thaurdir's "After
// Thaurdir is flipped" attack, 10128:A:4, once Midwinter's Crux's When Revealed has flipped him, 10126:A:1).
function revealingSideA(state: Pick<ScenarioState, "stack">, ctx: { effects: readonly Effect[] }, id: string): boolean {
  return state.stack.some((frame, at) => {
    if (frame.cardId !== id || (frame.frame !== "whenRevealed" && frame.frame !== "setup") || frame.data.kind !== "effect") return false;
    const above = state.stack[at + 1];
    if (frame.data.queue.length === 0 && frame.data.wait == null && (above?.frame === "forced" || above?.frame === "response")) return false;
    if (frame.data.sideA !== undefined) return frame.data.sideA;
    const effect = effectById(ctx, frame.data.effectId);
    return effect == null || recordSide(effect) !== "B";
  });
}

/** A Setup or When Revealed frame of the current quest card whose instructions implement lines of both sides: it is pushed showing side A (`EffectData.sideA`). */
export function stageFrameOfBothSides(state: Pick<ScenarioState, "cards">, frame: FrameName, sourceId: string | null, queue: readonly QueueItem[]): boolean {
  if ((frame !== "whenRevealed" && frame !== "setup") || sourceId == null || state.cards[sourceId]?.zone !== "questStage") return false;
  return queue.some((item) => causeSide(item) === "A") && queue.some((item) => causeSide(item) === "B");
}

/** The first side B instruction of such a frame starts: the card shows side B from now on. */
export function startsSideB(data: EffectData, item: QueueItem): boolean {
  return data.sideA === true && causeSide(item) === "B";
}

// The side of the printed line a queued instruction implements, or undefined when it names no line.
function causeSide(item: QueueItem): string | undefined {
  return item.cause && "line" in item.cause ? lineSide(item.cause.line) : undefined;
}

/** The side a stage shows as the quest arrives at it: side A for a stage of a quest deck that flips at the quest phase, else side B. */
export function arrivalFace(state: Pick<ScenarioState, "stages">, code: string | undefined): "A" | "B" {
  return code != null && deckStage(state, code) ? "A" : "B";
}

/** Where the quest goes when the stage `currentCode` is defeated, for an ordered quest (null for any other): to the top stage of the deck (`next`), to a
 * choice the first player makes (`ask`, once: the verb that asked it has put the chosen stage on top, and `stageChoice` is "asking"), or nowhere (`end`: the
 * deck is empty or the stage is the last one, so defeating it wins the game). */
export type OrderedNext = { kind: "next"; id: string } | { kind: "ask" } | { kind: "end" };

export function orderedNext(state: ScenarioState, currentCode: string): OrderedNext | null {
  if (!orderedQuest(state)) return null;
  const top = state.questDeck[0];
  // A quest deck of stage 2s (Mount Gundabad) has no stage 3: every stage leads to the top of the deck and the last one defeated wins the game.
  const deck = stageDeck(state);
  // A stage that does not look at the next ones is the last the quest has (Corsair Pursuit, 11021): defeating it wins the game, whatever stage cards are left in the deck.
  const stage = state.stages.find((entry) => entry.code === currentCode);
  const look = stage?.look;
  if (top == null || (look == null && !deck)) return { kind: "end" };
  if (look != null && state.stageChoice == null && state.questDeck.length >= 2 && (deck || stage?.lookAny === true || headingIs(state, "onCourse"))) return { kind: "ask" };
  return { kind: "next", id: top };
}

/** ShuffleStages: the quest cards named by `codes` that are in the quest deck go on top of it in a random order; the others keep their order below. */
export function shuffleStages(state: ScenarioState, codes: readonly string[]): ScenarioState {
  const named = state.questDeck.filter((id) => codes.includes(state.cards[id]?.code ?? ""));
  const rest = state.questDeck.filter((id) => !named.includes(id));
  const shuffled = shuffleIds(named, state.seed, state.seedCursor);
  return { ...state, questDeck: [...shuffled.ids, ...rest], seedCursor: shuffled.cursor };
}

/** The stages the first player looks at: the top `count` of the quest deck. */
export function lookedStages(state: ScenarioState, count: number): string[] {
  return state.questDeck.slice(0, count);
}

/** The stage chosen goes to the bottom of the quest deck and the others looked at stay on top (LookAtStages `bottom`, 19140:B:2). */
export function bottomStage(state: ScenarioState, chosen: string): ScenarioState {
  return moveCard(state, chosen, { zone: "questDeck" });
}

/** The stage chosen goes on top, and every other stage looked at goes to the bottom of the quest deck. */
export function keepStage(state: ScenarioState, looked: readonly string[], chosen: string): ScenarioState {
  let next = state;
  for (const id of looked) if (id !== chosen) next = moveCard(next, id, { zone: "questDeck" });
  return next;
}

/** A quest stage that prints Victory (11016, 11017 to 11020) goes to the victory display when it is defeated, in a game with ships: the campaign card
 * counts "stage 2B quest cards in the victory display" (11171:B:4; ltp.victory-display). The gate is `sea`, the state of a game with a Heading card: a stage that prints Victory in any other game
 * goes where it always went, and no other quest in a game with ships is told apart. */
export function stageToVictory(state: ScenarioState, cards: ReadonlyMap<string, PrintedCard>, code: string): boolean {
  // A quest deck of stage 2s: the stage 1 and each stage 2 that is defeated are added to the victory display (19134:B:1, emce.bypassing "players will either add it to their victory display or win the game").
  if (stageDeck(state)) return printedOf(cards, code).victory != null;
  return state.sea != null && printedOf(cards, code).victory != null;
}
