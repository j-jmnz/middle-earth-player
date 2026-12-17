// Rules: rr.step-3-2, rr.step-6-4-1 (data/rules/entries.json).
//
// The prepared answer (docs/design-system-table.md, Live signals; docs/plans/online-multiplayer.md, 12): while the other player decides, a player names a commit or a defender for the question that comes next.
// Nothing here is the engine's and nothing is sent early: the table asks `preparedStep` on each state, and the answer is a normal intent that goes through the same reduce, the same sender check and the same room as
// one the player taps. It holds only for the round it was made in. It is dropped when the question comes and the answer is no longer legal, when the round ends, when the game ends, and by Undo. It lives in
// memory and in the open table's row on the device (`preparedJson`, `parsePrepared`): a reconnect keeps it (the table is the same) and so does a restart of the app, while the round it was made in is still on.
import { reduceChecked, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../rules/engine/reduce.ts";

/** What the player prepared. `round` is the round it was made in. */
export type Prepared = { kind: "defend"; cardId: string; round: number } | { kind: "commit"; cardIds: readonly string[]; round: number };

/** Why a prepared answer went without being sent. */
export type DropWhy = "illegal" | "round" | "over";

export type PreparedStep = { step: "wait" } | { step: "send"; intent: PlayerIntent } | { step: "drop"; why: DropWhy };

/** The intent a prepared answer sends when its question comes. */
export function intentOf(prepared: Prepared): PlayerIntent {
  return prepared.kind === "defend" ? { type: "DeclareDefender", defenderId: prepared.cardId } : { type: "Commit", cardIds: [...prepared.cardIds] };
}

/** Whether the table is at the question this kind of answer is for. */
function asked(prepared: Prepared, game: ScenarioState): boolean {
  return prepared.kind === "defend" ? game.window?.kind === "defense" : game.mode === "questCommit" && game.window?.kind === "pass";
}

/**
 * What to do with a prepared answer at `game`. `mine`: the engine asks this seat now. A question of another kind, or the other player's turn, leaves it waiting. The question of its kind sends it when the engine
 * accepts it as this seat's intent and drops it when not. A new round or an ended game drops it first.
 */
export function preparedStep(prepared: Prepared, game: ScenarioState, ctx: ReduceContext, seat: number, mine: boolean): PreparedStep {
  if (game.lost || game.stageCleared) return { step: "drop", why: "over" };
  if (game.round !== prepared.round) return { step: "drop", why: "round" };
  if (!mine || !asked(prepared, game)) return { step: "wait" };
  const intent = intentOf(prepared);
  return reduceChecked(game, intent, ctx, { sender: seat }).ok ? { step: "send", intent } : { step: "drop", why: "illegal" };
}

/** A prepared commit with `cardId` added, or taken out when it holds it; the last one out leaves nothing. */
export function toggledCommit(prepared: Prepared | null, cardId: string, round: number): Prepared | null {
  const held = prepared?.kind === "commit" && prepared.round === round ? prepared.cardIds : [];
  const next = held.includes(cardId) ? held.filter((id) => id !== cardId) : [...held, cardId];
  return next.length === 0 ? null : { kind: "commit", cardIds: next, round };
}

/** The answer as the table's row on the device keeps it. */
export const preparedJson = (prepared: Prepared): string => JSON.stringify(prepared);

const MAX_IDS = 64;
const MAX_ID = 24;
const idOk = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= MAX_ID;

/** An answer read back from `preparedJson`, or null when the text is not one (a row from another version, a damaged value): nothing is sent for what does not read. */
export function parsePrepared(text: string | null): Prepared | null {
  if (text === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const item = value as Record<string, unknown>;
  if (typeof item.round !== "number" || !Number.isInteger(item.round) || item.round < 0) return null;
  if (item.kind === "defend" && idOk(item.cardId)) return { kind: "defend", cardId: item.cardId, round: item.round };
  if (item.kind === "commit" && Array.isArray(item.cardIds) && item.cardIds.length > 0 && item.cardIds.length <= MAX_IDS && item.cardIds.every(idOk)) return { kind: "commit", cardIds: item.cardIds, round: item.round };
  return null;
}
