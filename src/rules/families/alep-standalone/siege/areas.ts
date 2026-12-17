// Rules: alep.multiple-stages, alep.west-and-east (data/rules/entries.json). The areas of The Siege of Erebor: the stages in a line, each with its main quest, staging area and active location (`ScenarioState.siege`), the seats at them, and the view of a stage.
// The areas of families/breaking/areas.ts are keyed by seat; here they are keyed by stage, so a stage no player is at keeps its own. Each function of that file calls the one of the same name here while `state.siege` is set (the head of an area is a seat, as there, or `seatCount + stage index`
// for a stage with no player: the address a Destination `area`, a view and a focus name it by), and no other game reaches this file.
import type { CardInstance, ScenarioState } from "../../../core/state.ts";
import { printedOf } from "../../../core/printed.ts";
import { livingSeats } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { SiegeStage } from "./types.ts";

/** The code of Eaves of Mirkwood, whose Forced effect hears that it left the staging area (502022:A:2). */
export const EAVES_OF_MIRKWOOD = "502022";

const PLAYER_ZONES: ReadonlySet<string> = new Set(["hand", "heroes", "play", "discard", "deck", "seatStaging"]);

/** The stages in the line, west to east, with their positions. A stage that left play is not listed. */
export function stageIndexes(state: ScenarioState): number[] {
  return (state.siege?.stages ?? []).flatMap((stage, index) => (stage.gone ? [] : [index]));
}

/** The index in the line of the stage a seat is at, or the one an address names (`seatCount + index`). */
export function stageIndexOf(state: ScenarioState, seat: number): number {
  return seat >= state.seatCount ? seat - state.seatCount : (state.siege?.at[seat] ?? 0);
}

/** The head of the area of stage `index`: the lowest living seat at it, or its address when no player is there. */
export function stageHead(state: ScenarioState, index: number): number {
  const at = state.siege?.at ?? [0, 0];
  for (let seat = 0; seat < state.seatCount; seat += 1) if (at[seat] === index && !state.seats[seat]?.eliminated) return seat;
  return state.seatCount + index;
}

/** The head of the area the seat (or address) has. */
export function siegeHeadOf(state: ScenarioState, seat: number): number {
  return seat >= state.seatCount ? seat : stageHead(state, stageIndexOf(state, seat));
}

/** The stage record a seat or address names. */
export function stageOfHead(state: ScenarioState, seat: number): SiegeStage | undefined {
  return state.siege?.stages[stageIndexOf(state, seat)];
}

/** The heads of every stage in play, west to east, empty stages included (each game step resolves over all of them, alep.west-and-east). */
export function stageHeads(state: ScenarioState): number[] {
  return stageIndexes(state).map((index) => stageHead(state, index));
}

/** The heads of the stages that have a player, west to east: the seats a step resolves for once, in the order of the line. */
export function siegeAreaSeats(state: ScenarioState): number[] {
  return stageHeads(state).filter((head) => head < state.seatCount);
}

/** The living seats at a stage, in player order from the first player. */
export function seatsAt(state: ScenarioState, index: number): number[] {
  const count = Math.max(1, state.seatCount);
  return livingSeats(state).filter((seat) => state.siege?.at[seat] === index).sort((left, right) => ((left - state.firstPlayer + count) % count) - ((right - state.firstPlayer + count) % count));
}

/** The enemies in the staging area of a stage (the cards of the type enemy). */
export function enemiesAt(state: ScenarioState, index: number, ctx: ReduceContext): string[] {
  return (state.siege?.stages[index]?.staging ?? []).filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy");
}

/** Whether the effect that resolves is a player card's: only then does a card consider just the players and cards at its stage (alep.multiple-stages). */
export function siegeIsolated(state: ScenarioState): boolean {
  const top = state.stack[state.stack.length - 1];
  const card = top?.cardId ? state.cards[top.cardId] : undefined;
  return card != null && (PLAYER_ZONES.has(card.zone) || (card.zone === "attached" && card.controller != null && card.owner == null));
}

/** The first player an effect of the stage's area reads. */
function areaFirst(state: ScenarioState, head: number): number {
  return seatsAt(state, stageIndexOf(state, head))[0] ?? state.firstPlayer;
}

/** The stage a staging card lies in: its list, or the viewed stage while the card lies in the view's staging area only. */
function stagingIndex(state: ScenarioState, id: string): number | null {
  const stages = state.siege?.stages ?? [];
  const viewed = state.viewSeat != null ? stageIndexOf(state, state.viewSeat) : -1;
  const found = stages.findIndex((stage, index) => index !== viewed && stage.staging.includes(id));
  if (found >= 0) return found;
  if (viewed >= 0) return state.staging.includes(id) ? viewed : null;
  return stages.findIndex((stage) => stage.staging.includes(id)) >= 0 ? stages.findIndex((stage) => stage.staging.includes(id)) : null;
}

/** The head of the area whose staging area holds the card, or null. */
export function siegeAreaOf(state: ScenarioState, id: string): number | null {
  const index = stagingIndex(state, id);
  return index == null ? null : stageHead(state, index);
}

/** The head of the area the card is in: its staging area, active location or quest, the engagement of a player, or the host it is attached to. */
export function siegeAreaHeadOf(state: ScenarioState, id: string, depth = 0): number | null {
  const card = state.cards[id];
  if (!card || depth > 3) return null;
  const staged = stagingIndex(state, id);
  if (staged != null) return stageHead(state, staged);
  const stages = state.siege?.stages ?? [];
  const viewed = state.viewSeat != null ? stageIndexOf(state, state.viewSeat) : -1;
  const index = stages.findIndex((stage, at) => stage.active === id || stage.quest === id || (at === viewed && (state.activeLocation === id || state.questStage === id)));
  if (index >= 0) return stageHead(state, index);
  if (card.zone === "engaged" && card.controller != null) return siegeHeadOf(state, card.controller);
  return card.host ? siegeAreaHeadOf(state, card.host, depth + 1) : null;
}

/** The encounter cards in the seat's staging area. */
export function siegeStagingOf(state: ScenarioState, seat: number): readonly string[] {
  const head = siegeHeadOf(state, seat);
  return state.viewSeat === head ? state.staging : (stageOfHead(state, head)?.staging ?? []);
}

/** The staging cards in no stage's staging area (a card being revealed). */
export function siegeSharedStaging(state: ScenarioState): readonly string[] {
  const owned = new Set((state.siege?.stages ?? []).flatMap((stage) => stage.staging));
  return state.staging.filter((id) => !owned.has(id));
}

/** The quest card at the seat's stage. */
export function siegeStageOf(state: ScenarioState, seat: number): string | null {
  const head = siegeHeadOf(state, seat);
  return state.viewSeat === head ? state.questStage : (stageOfHead(state, head)?.quest ?? null);
}

/** The head of the area whose main quest is the card. */
export function siegeStageSeat(state: ScenarioState, id: string): number | null {
  if (state.viewSeat != null && state.questStage === id) return state.viewSeat;
  const index = (state.siege?.stages ?? []).findIndex((stage) => stage.quest === id);
  return index < 0 ? null : stageHead(state, index);
}

/** The seat's active location at its stage. */
export function siegeActiveOf(state: ScenarioState, seat: number): string | null {
  const head = siegeHeadOf(state, seat);
  return state.viewSeat === head ? state.activeLocation : (stageOfHead(state, head)?.active ?? null);
}

/** The active locations of every stage in play, west to east (the viewed stage's is the view's). */
export function siegeActives(state: ScenarioState): string[] {
  const viewed = state.viewSeat != null ? stageIndexOf(state, state.viewSeat) : -1;
  return (state.siege?.stages ?? []).flatMap((stage, index) => (stage.gone ? [] : [index === viewed ? state.activeLocation : stage.active])).filter((id): id is string => id != null);
}

/** The state as the seat (or the address of an empty stage) sees it: its stage's staging area, main quest and active location in the shared fields. */
export function siegeViewOf(state: ScenarioState, seat: number): ScenarioState {
  const head = siegeHeadOf(state, seat);
  if (state.viewSeat === head) return state;
  const stage = stageOfHead(state, head);
  if (!stage) return state;
  const first = siegeIsolated(state) ? { firstPlayer: areaFirst(state, head) } : {};
  return { ...state, ...first, staging: stage.staging, questStage: stage.quest, activeLocation: stage.active, secondActiveLocation: null, viewSeat: head };
}

/** What a function did to a view of the stage, written back: the stage takes the view's staging area, main quest and active location, the shared staging list is rebuilt from the original. */
export function siegeMergeView(state: ScenarioState, asked: number, view: ScenarioState): ScenarioState {
  const head = siegeHeadOf(state, asked);
  const siege = view.siege ?? state.siege;
  const was = state.siege?.stages[stageIndexOf(state, head)];
  if (!siege || !was) return view;
  const index = stageIndexOf(state, head);
  const elsewhere = new Set(siege.stages.flatMap((stage, at) => (at === index ? [] : stage.staging)));
  const now = view.staging.filter((id) => !elsewhere.has(id) && view.cards[id]?.zone === "staging");
  const stages = siege.stages.map((stage, at) => (at === index ? { ...stage, staging: now, quest: view.questStage, active: view.activeLocation } : stage));
  const kept = state.staging.filter((id) => !was.staging.includes(id) || now.includes(id) || elsewhere.has(id));
  const added = [...now, ...elsewhere].filter((id) => !state.staging.includes(id));
  const { viewSeat: _seat, ...plain } = view;
  // The view's first player is the stage's own while a player card resolves (siegeViewOf), unless the view passed the token on.
  const first = siegeIsolated(state) && view.firstPlayer === areaFirst(state, head) ? { firstPlayer: state.firstPlayer } : {};
  const merged: ScenarioState = { ...plain, ...first, siege: { ...siege, stages }, questStage: state.questStage, activeLocation: state.activeLocation, secondActiveLocation: state.secondActiveLocation, staging: [...kept, ...added] };
  return { ...merged, staging: merged.staging.filter((id) => merged.cards[id]?.zone === "staging") };
}

/** The card leaves every stage list it was in (core/zones.ts moveCard, before the zone's own removal). */
export function siegeLeave(state: ScenarioState, id: string): ScenarioState {
  const siege = state.siege;
  if (!siege) return state;
  const card = state.cards[id];
  const index = siege.stages.findIndex((stage) => stage.staging.includes(id));
  // Where an enemy was when it left, kept for the effects that name "the stage it was at".
  const was = index >= 0 ? index : card?.zone === "engaged" && card.controller != null ? stageIndexOf(state, card.controller) : -1;
  const last = was >= 0 && siege.last?.[id] !== was ? { last: { ...siege.last, [id]: was } } : {};
  if (!siege.stages.some((stage) => stage.staging.includes(id) || stage.active === id || stage.quest === id)) return was >= 0 && "last" in last ? { ...state, siege: { ...siege, ...last } } : state;
  return { ...state, siege: { ...siege, ...last, stages: siege.stages.map((stage) => (stage.staging.includes(id) || stage.active === id || stage.quest === id ? { ...stage, staging: stage.staging.filter((other) => other !== id), active: stage.active === id ? null : stage.active, quest: stage.quest === id ? null : stage.quest } : stage)) } };
}

/** The card arrived in a zone of a stage (core/zones.ts moveCard, after the zone's own placement): into the staging area of the area named, the quest or active slot of the seat named. `before` is the state before the card arrived: the shared slots go back to it when the card belongs to another stage. */
export function siegeEnter(state: ScenarioState, id: string, dest: { zone: string; area?: number; seat?: number }, from: CardInstance, before: ScenarioState): ScenarioState {
  const siege = state.siege;
  if (!siege) return state;
  const viewed = state.viewSeat != null ? stageIndexOf(state, state.viewSeat) : -1;
  const place = (index: number, patch: Partial<SiegeStage>): ScenarioState => ({ ...state, siege: { ...siege, stages: siege.stages.map((stage, at) => (at === index ? { ...stage, ...patch } : stage)) } });
  if (dest.zone === "staging") {
    const area = dest.area ?? (from.zone === "engaged" ? from.controller : null);
    if (area == null) return state;
    const index = stageIndexOf(state, area);
    const stage = siege.stages[index];
    return !stage || index === viewed || stage.staging.includes(id) ? state : place(index, { staging: [...stage.staging, id] });
  }
  if (dest.zone !== "questStage" && dest.zone !== "activeLocation") return state;
  const index = dest.seat != null ? stageIndexOf(state, dest.seat) : viewed;
  if (index < 0 || index === viewed) return state;
  const slot = dest.zone === "questStage" ? "quest" : "active";
  const put = place(index, { [slot]: id });
  return dest.zone === "questStage" ? { ...put, questStage: before.questStage } : { ...put, activeLocation: before.activeLocation };
}

/** The seat (or the address of an empty stage) whose view an instruction runs in: the stage of the encounter card whose effect it is ("this stage's staging area"), else the acting seat's own stage. */
export function siegeFocusSeat(state: ScenarioState, focus: { seat: number; sourceId: string | null }): number {
  if (!state.siege || focus.sourceId == null) return focus.seat;
  return siegeAreaHeadOf(state, focus.sourceId) ?? focus.seat;
}

/** Where a card an effect adds to "the staging area" goes: the viewed stage's, else the seat's own. */
export function siegeStagingDest(state: ScenarioState, seat: number): { zone: "staging"; area: number } {
  return { zone: "staging", area: state.viewSeat ?? siegeHeadOf(state, seat) };
}
