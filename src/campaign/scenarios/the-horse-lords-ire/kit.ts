// Rules: rr.damage, alep.faq-300071 (data/rules/entries.json); ledger lines of The Horse Lord's Ire (data/printed/oaths-of-the-rohirrim.json).
// The shared pieces of this scenario's lines tests (lines.test.ts, mounts.test.ts): the codes, a table from a layout and what a card holds.
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { idOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

export const ID = "the-horse-lords-ire";
export const STEEDS = "300071";
export const FLINTHOOF = "300072";
export const BRIGHTMANE = "300073";
export const FELAROF = "300074";
export const THRUK = "300075";
export const POUNCER = "300079";
export const PASTURE = "300080";
export const STAGE_1 = "300091";
export const STAGE_2 = "300092";
export const STAGE_3 = "300093";
// A card of the Ambush deck that is not vast and is no Mount: a plain location the tests can place.
export const FARMHOUSE = "300031";
export const table = (layout: Layout, effects: readonly Effect[], extra: readonly string[] = [FARMHOUSE]) => tableFromLayout(ID, { stage: STAGE_1, ...layout }, { effects, extra });
export const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;
