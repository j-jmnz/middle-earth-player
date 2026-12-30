// Rules: rr.action-windows, rr.framework-steps, rr.response (data/rules/entries.json).
//
// When the table answers for the player, on the player's own standing settings (table-settings.ts):
// - with no enemy engaged, the windows before combat (5.3) and before the enemies attack (6.2) are passed, Stops on or off, unless the
//   player made one a stop (Stops on) or a card usable there is new;
// - a step's action window that is not one of the player's stops is passed, unless a card usable there is new since the
//   last stop (a card just drawn); planning, the quest commit, Responses, cancels and every pick always ask;
// - the run to the next stop ("Skip to …") passes the windows between here and the next stop;
// - a free Response (no cost, nothing to choose but a target) the player set to Always is used when it is offered; the engine then asks for the target.
// Every answer is an ordinary intent in the save: Undo takes it back, and the table then asks at that window.
import type { Effect, Instruction } from "../../catalog/boundary.ts";
import { nextEnemyGroup } from "../../rules/combat/combat.ts";
import { attackKey } from "../../rules/families/south/watcher.ts";
import { effectById } from "../../rules/windows/listen.ts";
import { seatAfterPass } from "../../rules/windows/pass.ts";
import type { LegalIntent, PlayerIntent, ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
import type { TableStore } from "../store/store.ts";

import { windowPoint } from "./rail.ts";
import type { Sheet } from "../choice/sheet-types.ts";
import { STOP_POINTS, type TableSettings } from "../../ui/table-settings.ts";

/**
 * The cards a sheet lets the player use or play now, for the pauses: a card the pools cannot pay for yet counts too, since an Action may
 * bring the resource first.
 */
export function usableIds(sheet: Sheet): string[] {
  if (sheet.kind !== "window") return [];
  return [...sheet.plays, ...sheet.unpaid, ...sheet.triggers.map((item) => item.cardId)];
}

/** True for an ordinary step action window the table may pass: not planning, not the commit, not a pick. */
export function passableWindow(game: ScenarioState, sheet: Sheet, legal: readonly LegalIntent[]): boolean {
  if (sheet.kind !== "window" || sheet.commit || game.mode === "planning" || game.lost || game.stageCleared) return false;
  if (!legal.some((intent) => intent.type === "Pass")) return false;
  return windowPoint(game) != null;
}

/** The settings the table's answers read (table-settings.ts): a caller selects just these, so a change to another setting does not render it. */
export type StopSettings = Pick<TableSettings, "stopsOn" | "stops" | "alwaysUse">;

export type StopInput = {
  game: ScenarioState;
  sheet: Sheet;
  legal: readonly LegalIntent[];
  settings: StopSettings;
  // The run to the next stop is on: pass every window up to the next stop, new cards or not.
  running: boolean;
  // The player went back to this window with Undo: ask here.
  held: boolean;
  // The cards usable at a window the player was last asked at.
  seen: ReadonlySet<string>;
};

// The windows before the shadow cards are dealt (5.3) and before the enemies attack (6.2): with no enemy engaged there is no combat to prepare for.
const COMBAT_POINTS: ReadonlySet<string> = new Set(["5.3", "6.2"]);

// An enemy in the staging area that counts as engaged with the players (Durin's Bane, the Watcher) attacks too: the rules layer says so (nextEnemyGroup).
export function noEnemyEngaged(game: ScenarioState): boolean {
  return !Object.values(game.cards).some((card) => card.zone === "engaged") && nextEnemyGroup(game) == null;
}

/** "pass" when the table answers this window for the player, "ask" otherwise. */
export function stopDecision(input: StopInput): "pass" | "ask" {
  const { game, sheet, legal, settings, running, held, seen } = input;
  if (held || !passableWindow(game, sheet, legal) || (sheet.kind === "window" && sheet.loses)) return "ask";
  const point = windowPoint(game);
  if (!point) return "ask";
  // With no enemy engaged with any seat, the combat windows are passed, Stops on or off, unless the player made one a stop (Stops on)
  // or a card usable there is new since the player was last asked.
  if (COMBAT_POINTS.has(point.id) && noEnemyEngaged(game) && !(settings.stopsOn && settings.stops.includes(point.id))) {
    return running || usableIds(sheet).every((id) => seen.has(id)) ? "pass" : "ask";
  }
  if (settings.stops.includes(point.id)) return "ask";
  if (running) return "pass";
  if (!settings.stopsOn) return "ask";
  // A card usable here that the player has not been asked about since the last stop: ask.
  return usableIds(sheet).every((id) => seen.has(id)) ? "pass" : "ask";
}

// The windows of one enemy's attack, in order (rr.attack-resolution-chart).
const ATTACK_STEPS: readonly string[] = ["defense", "shadow", "damage", "end"];

// An attack is still to come in this combat phase once the one being made ends: the rules layer's next group (any seat's enemy, or this enemy's next
// attack), read as the attack's end leaves it (combat/shadow.ts counts the attack as made there; an immediate attack is not counted).
function anotherAttack(game: ScenarioState): boolean {
  if (game.phase !== "Combat") return false;
  const now = game.pendingAttack;
  if (!now || now.immediate) return nextEnemyGroup(game) != null;
  return nextEnemyGroup({ ...game, resolvedAttacks: [...game.resolvedAttacks, attackKey(game, now.enemyId, now.seat)] }) != null;
}

/** The window a pass leaves, for the top bar's count (pause-trail.ts): each seat passes the same window in turn, and it is counted once. */
export function windowKey(game: ScenarioState): string {
  return `${game.round}:${windowPoint(game)?.id ?? ""}:${game.pendingAttack?.enemyId ?? ""}`;
}

/** The window the table pauses at next after the one the game is at, as far as the table can tell (a choice or a new card asks sooner): the player's next stop, or null for planning. */
export function nextStopPoint(game: ScenarioState, settings: StopSettings): string | null {
  const here = windowPoint(game)?.id ?? null;
  // Planning always asks: from the resource window the run ends there, and later in the round it ends there at the latest,
  // after the next round's resource window.
  if (here == null || here === "resourceActions") return null;
  const order = STOP_POINTS as readonly string[];
  const ahead = order.slice(order.indexOf(here) + 1);
  // The steps of an enemy's attack come again for the next enemy: with one still to attack, a pause at any of them comes before the later windows.
  const inAttack = ATTACK_STEPS.includes(here);
  const sooner = inAttack ? ahead.filter((point) => ATTACK_STEPS.includes(point)) : [];
  const again = inAttack && anotherAttack(game) ? ATTACK_STEPS : [];
  return [...sooner, ...again, ...ahead, "resourceActions"].find((point) => settings.stops.includes(point)) ?? null;
}

/**
 * The seat the table asks next at the window the game is at, when that window is one of the player's pauses and a seat has not passed it yet (rr.action-windows:
 * the window goes round in player order); else null. A run to the next pause would end at that seat, as a plain Pass does, so the dock offers no run there and the top bar names the seat.
 */
export function nextSeatHere(game: ScenarioState, settings: StopSettings): number | null {
  const here = windowPoint(game)?.id ?? null;
  if (here == null || !settings.stopsOn || !settings.stops.includes(here)) return null;
  return seatAfterPass(game, [...game.passed, game.activeSeat]) ?? null;
}

/** Where the dock's pass to the next pause runs to at the latest, for its armed line: the next stop after this window (rail.ts names it), or planning. */
export function nextStopTitle(game: ScenarioState, settings: StopSettings, titleOf: (point: string) => string | null): string {
  const ahead = nextStopPoint(game, settings);
  const title = ahead ? titleOf(ahead) : null;
  return title ? title.charAt(0).toLowerCase() + title.slice(1) : "planning";
}

const FREE_VERBS: ReadonlySet<string> = new Set(["Draw", "AddResources", "Ready", "ModifyStat", "LowerThreat", "Heal"]);

// An instruction that names a picked card or player waits on a choice.
function choiceFree(instruction: Instruction): boolean {
  if (!FREE_VERBS.has(instruction.verb)) return false;
  return !Object.values(instruction as Record<string, unknown>).some((value) => value === "picked");
}

// A target Pick of the player's own characters or players, with no pile to search or card to play: the one question an Always Response may ask.
const TARGETS: ReadonlySet<string> = new Set(["hero", "ally", "character", "player"]);
function targetPick(instruction: Instruction): boolean {
  if (instruction.verb !== "Pick") return false;
  const { pick } = instruction;
  return instruction.when == null && TARGETS.has(pick.type) && pick.from == null && pick.intoPlay == null && pick.top == null && pick.looked == null;
}

/**
 * A Response with no cost and no cancel whose only question is a target (Pippin draws, Glóin gains resources: nothing to
 * choose; Théodred's resource: which hero): the only kind a player may set to Always. The engine then asks for the target.
 */
export function isFreeResponse(effect: Effect | undefined): boolean {
  if (!effect || effect.timing !== "response" || effect.cost != null || effect.cancel != null) return false;
  const [first, ...rest] = effect.instructions;
  if (!first) return false;
  return targetPick(first) ? rest.length > 0 && rest.every((item) => FREE_VERBS.has(item.verb)) : effect.instructions.every(choiceFree);
}

/** The Trigger the table sends for a Response the player set to Always, when one is offered now; else null. */
export function alwaysUseIntent(game: ScenarioState, sheet: Sheet, ctx: ReduceContext, settings: StopSettings, held: boolean): PlayerIntent | null {
  if (held || game.window?.kind !== "response" || sheet.kind !== "trigger") return null;
  for (const item of sheet.options) {
    if (item.pay || !settings.alwaysUse.includes(item.effectId)) continue;
    if (!isFreeResponse(effectById(ctx, item.effectId))) continue;
    return { type: "Trigger", cardId: item.cardId, effectId: item.effectId };
  }
  return null;
}

// The most answers `follow` sends after one send; a run longer than this goes on from the effect, a moment later.
const FOLLOW_LIMIT = 60;

// What the table answers a moment with, or null when it asks (stops.ts).
export function tableAnswer(game: ScenarioState, sheet: Sheet, legal: readonly LegalIntent[], ctx: ReduceContext, settings: StopSettings, running: boolean, held: boolean, seen: ReadonlySet<string>): PlayerIntent | null {
  const always = alwaysUseIntent(game, sheet, ctx, settings, held);
  if (always) return always;
  return stopDecision({ game, sheet, legal, settings, running, held, seen }) === "pass" ? { type: "Pass" } : null;
}

/**
 * Sends the table's answers to the moments in the store, one after another, until a moment asks (table-hooks.ts, `follow`). An intent the reducer
 * refuses ends it, as asking does. Returns the windows it passed (`windowKey`), one entry for each Pass, for the top bar's count (pause-trail.ts).
 */
export function followAnswers(store: TableStore, ctx: ReduceContext, sheetOf: (game: ScenarioState, legal: readonly LegalIntent[]) => Sheet, settings: StopSettings, running: boolean, seen: ReadonlySet<string>): string[] {
  const passed: string[] = [];
  for (let sent = 0; sent < FOLLOW_LIMIT; sent += 1) {
    const now = store.getState();
    const intent = tableAnswer(now.game, sheetOf(now.game, now.legal), now.legal, ctx, settings, running, false, seen);
    if (!intent || !now.dispatch(intent)) return passed;
    if (intent.type === "Pass") passed.push(windowKey(now.game));
  }
  return passed;
}
