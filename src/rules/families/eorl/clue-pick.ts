// Rules: rr.objective-cards, rr.first-player, rr.printed (data/rules/entries.json); ledger lines 301018:A:2, 301020:B:3, 301024:A:2, 301029:A:1, 301030:A:2, 301032:A:1, 301033:A:2, 301034:A:1.
// The pick filters of The Aldburg Plot (src/catalog/effect-schema-pick.ts): `clue`, `hasClue`, `fewestClues`, `printedCost` and `mostStat`. A card that matches none of them, and a pick that names none, is left to the core.
import type { PickSpec } from "../../../catalog/boundary.ts";
import { modifiedStat } from "../../core/modified-stat.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { characters } from "../../combat/combat.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { clueHeroes, cluesOn, fewestClues, isClue } from "./clues.ts";

/** The printed cost of a card; an X cost or none counts 0 (the readings of the scenario's file, 301029:A:1). */
const printedCostOf = (state: ScenarioState, id: string, ctx: ReduceContext): number => printedOf(ctx.cards, state.cards[id]?.code ?? "").cost ?? 0;

/** The allies in play that the same player controls as the card, the card included. */
function alliesOfController(state: ScenarioState, id: string, ctx: ReduceContext): string[] {
  const seat = state.cards[id]?.controller;
  return seat == null ? [] : characters(state, seat, ctx.cards).filter((other) => printedOf(ctx.cards, state.cards[other]?.code ?? "").type === "ally");
}

/** The attachments on the same host as the attachment, itself included (306198:A:2: the attachment of the highest printed cost attached to the defending character). An attachment with no host has no peers. */
const attachmentsOfHost = (state: ScenarioState, id: string, ctx: ReduceContext): readonly string[] => {
  const host = state.cards[id]?.host;
  const here = host == null ? [] : (state.cards[host]?.attachments ?? []);
  return here.filter((other) => printedOf(ctx.cards, state.cards[other]?.code ?? "").type === "attachment");
};

/** Whether the card has the lowest or highest printed cost among its controller's allies, or, for an attachment, among the attachments on its host. */
function costExtreme(state: ScenarioState, id: string, which: "lowest" | "highest", ctx: ReduceContext): boolean {
  const attached = printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "attachment";
  const peers = attached ? attachmentsOfHost(state, id, ctx) : alliesOfController(state, id, ctx);
  if (!peers.includes(id)) return false;
  const costs = peers.map((other) => printedCostOf(state, other, ctx));
  return printedCostOf(state, id, ctx) === (which === "lowest" ? Math.min(...costs) : Math.max(...costs));
}

/** Whether the card is a ready character with the highest current stat among the ready characters its controller controls. */
function statExtreme(state: ScenarioState, id: string, stat: "defense" | "willpower", ctx: ReduceContext): boolean {
  const seat = state.cards[id]?.controller;
  if (seat == null) return false;
  const ready = characters(state, seat, ctx.cards).filter((other) => state.cards[other]?.exhausted === false);
  if (!ready.includes(id)) return false;
  const stats = ready.map((other) => modifiedStat(state, state.cards[other]!, stat, ctx.cards));
  return modifiedStat(state, state.cards[id]!, stat, ctx.cards) === Math.max(...stats);
}

/** False takes the card out of the pick: the family's Clue and extreme filters. */
export function clueFilter(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  if (spec.clue != null && isClue(state, id) !== spec.clue) return false;
  if (spec.hasClue != null && cluesOn(state, id).length > 0 !== spec.hasClue) return false;
  if (spec.fewestClues === true && !fewestClues(state, clueHeroes(state)).includes(id)) return false;
  if (spec.printedCost != null && !costExtreme(state, id, spec.printedCost, ctx)) return false;
  return spec.mostStat == null || statExtreme(state, id, spec.mostStat, ctx);
}
