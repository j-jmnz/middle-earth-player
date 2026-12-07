// Rules: rr.cancel (data/rules/entries.json); ledger line 300070:B:3 (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Table).
// What the Response of Defend the Beacon says before the tap: each amount of progress it may remove (the progress left, and the second tap when the last one goes: the side quest flips back to Reclaim the Beacon, and on stage 2B the players lose at once, on stage 3B at the end of
// the round). The engine decided every number (the progress on the side quest, the stage); nothing here changes one.
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { BEACON_QUEST } from "../../../rules/families/eorl/beacon.ts";

import { cancelCaution, cancelRow } from "./beacon-words.ts";
import type { FireRow } from "../../choice/aflame-sheets.ts";

const RESPONSE = "300070:response:1";
const HILLTOP = "300089";
const LAST_PUSH = "300090";

/** The stage the loss of the hold would be read on: "2" and "3" lose, "1" does not. */
const stageOf = (game: ScenarioState): "1" | "2" | "3" | null => {
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  if (stage?.face !== "B") return null;
  return stage.code === HILLTOP ? "2" : stage.code === LAST_PUSH ? "3" : "1";
};

const questOf = (game: ScenarioState) => Object.values(game.cards).find((card) => card.code === BEACON_QUEST && card.face === "B" && card.zone !== "discard");

/** The warning when removing `amount` progress takes the last one off Defend the Beacon on a stage that loses with Reclaim up; null otherwise. */
function lastProgressCaution(game: ScenarioState, amount: number): string | null {
  const quest = questOf(game);
  return quest && amount >= quest.progress ? cancelCaution(stageOf(game)) : null;
}

/** The row of the number `id` in the amount the Response asks: the progress it leaves, and the caution when it is the last. Null for another source. */
export function cancelAmountRow(game: ScenarioState, id: string, sourceId: string | null | undefined): FireRow | null {
  const amount = Number(id);
  const quest = questOf(game);
  if (sourceId == null || game.cards[sourceId]?.code !== BEACON_QUEST || !quest || !Number.isInteger(amount)) return null;
  const caution = lastProgressCaution(game, amount);
  return { label: cancelRow(amount, Math.max(0, quest.progress - amount)), mark: { icon: "damage", value: amount, danger: caution != null }, ...(caution ? { caution } : {}) };
}

/** The warning on the Response itself when the one progress it can remove is the last (the amount is not asked then: it is the only one); null for any other offer. */
export function cancelOfferCaution(game: ScenarioState, effect: Pick<Effect, "id">): string | null {
  if (effect.id !== RESPONSE) return null;
  const quest = questOf(game);
  return quest && quest.progress === 1 ? lastProgressCaution(game, 1) : null;
}
