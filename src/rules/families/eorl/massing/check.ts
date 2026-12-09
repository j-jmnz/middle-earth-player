// Rules: rr.constant-ability, rr.cannot, rr.reveal, rr.in-play-and-out-of-play (data/rules/entries.json); ledger line 305168:A:2.
//
// The constant check of Massing at the Isen (rr.constant-ability: it holds any time the condition is met): "If there are 5 or more damage tokens on Massing at the Isen, remove 5 and reveal the top card of the Massing deck. If you cannot, the players lose the game." The check is the settle hook, read as soon as nothing is resolving and no window waits for a player. An attack or a strike in progress holds it back: one attack runs at a time (rr.attacks-outside-the-combat-phase), so a reveal that makes an attack (Bitter Betrayal) cannot start inside the Warchief's own attack, and the count reached inside an attack is checked when the attack has ended (a recommended reading, docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Readings);
// each pass takes 5 tokens off (so a count of 10 or more reveals again, and the loop ends), then reveals the next Massing card or, with none left, the players lose. The Massing deck is the set-aside cards with the trait Massing, one drawn by the game's seed (the deviation from an ordered
// pile is in docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Readings: Massing at the Isen and the Massing deck). A game whose records hold no `massingCheck` stops at the first check.
import { gameReads } from "../../../core/game-reads.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { effectCause } from "../../../core/cause.ts";
import { drawRandomSetAside, withTrait } from "../../../core/set-aside-draw.ts";
import { flagged, updateCard, type ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { startReveal } from "../../../windows/frames.ts";
import { effectsOf } from "../../../windows/listen.ts";
import { patchTop, topFrame } from "../../../windows/windows.ts";

/** Tokens that bring a Massing card (the table words read it too). */
export const MASSING_LIMIT = 5;

export function massingCheck(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (!gameReads(state, ctx, '"massingCheck"') || state.modifiers.length === 0) return state;
  if (state.stack.length > 0 || state.lost || state.failure || state.stageCleared || state.pendingAttack || state.pendingStrike || state.window != null) return state;
  // The card holding the flag, found through its modifier (the modifier list is short; the card table is not).
  const holder = state.modifiers.find((modifier) => modifier.stat === "massingCheck" && modifier.amount > 0)?.instanceId;
  const massing = holder != null ? state.cards[holder] : undefined;
  if (!massing || massing.zone !== "staging" || massing.damage < MASSING_LIMIT || !flagged(state, massing.id, "massingCheck")) return state;
  const removed = updateCard(state, massing.id, { damage: massing.damage - MASSING_LIMIT });
  const drawn = drawRandomSetAside(removed, withTrait(removed, ctx.cards, "Massing"));
  if (!drawn) return { ...removed, lost: true, lossReason: "The Massing deck was empty when Massing at the Isen called for a card", window: null, pendingAttack: null };
  const revealed = startReveal({ ...removed, seedCursor: removed.seedCursor + 1 }, removed.firstPlayer, ctx, steps, drawn);
  // The reveal is the card's own line (305168:A:2), not the staging step's: its step names that record as the cause.
  const top = topFrame(revealed);
  const record = effectsOf(ctx, massing.code).find((effect) => effect.lines.includes("305168:A:2"));
  return record != null && top?.data.kind === "reveal" && top.cardId === drawn ? patchTop(revealed, { data: { ...top.data, cause: effectCause(record) } }) : revealed;
}
