// Rules: rr.defending-player, rr.exhausted (data/rules/entries.json); ledger line 132059:A:1.
// "The defending player must declare the character he controls with the most damage as the defender. (Even if exhausted.)": the attack in progress holds `mustDefend`, so only the most damaged characters of the defending seat may be declared (an exhausted one too) and the attack
// cannot be left undefended while one can defend.
import { isAllyLike, printedOf, type PrintedCard } from "../../core/printed.ts";
import { modifiedStat } from "../../core/keywords.ts";
import type { ScenarioState } from "../../core/state.ts";
import { poisonOn, topPoison } from "../alep-standalone/hobbit/poison.ts";

/** MustDefendMostDamaged: the attack in progress must be defended by the most damaged character of the defending seat. */
export function mustDefendMostDamaged(state: ScenarioState): ScenarioState {
  return state.pendingAttack ? { ...state, pendingAttack: { ...state.pendingAttack, mustDefend: true } } : state;
}

/** Why the attack in progress must be defended by the characters `requiredDefenders` names: the most damaged ones (Ravenous Warg), or the ready ones with the highest Willpower (Sudden Ambush). */
export function mustDeclareReason(must: true | "willpower" | "poison"): string {
  if (must === "poison") return "The defending player must declare the ready character with the most poison tokens";
  return must === "willpower" ? "The defending player must declare a ready character with the highest Willpower" : "The defending player must declare the character with the most damage";
}

/** The characters of the defending seat that must defend the attack in progress (the most damaged ones, or with `willpower` the ready ones with the highest Willpower), while it must be defended by one (null otherwise). */
function requiredDefenders(state: ScenarioState, cards: ReadonlyMap<string, PrintedCard>): string[] | null {
  const attack = state.pendingAttack;
  if (!attack?.mustDefend) return null;
  const seat = state.seats[attack.seat];
  const ids = [...(seat?.heroes ?? []), ...(seat?.play ?? []).filter((id) => state.cards[id] != null && state.cards[id].host == null && isAllyLike(printedOf(cards, state.cards[id].code)))];
  // `willpower` (The Aldburg Plot, 301034:A:1): the ready characters with the highest Willpower.
  if (attack.mustDefend === "willpower") {
    const ready = ids.filter((id) => state.cards[id]?.exhausted !== true);
    const top = Math.max(0, ...ready.map((id) => modifiedStat(state, state.cards[id]!, "willpower", cards)));
    return ready.filter((id) => modifiedStat(state, state.cards[id]!, "willpower", cards) === top);
  }
  // `poison` (Crazy Cob, 503052:A:1): the ready characters with the most poison tokens.
  if (attack.mustDefend === "poison") {
    const ready = ids.filter((id) => state.cards[id]?.exhausted !== true);
    const top = topPoison(state, ready);
    return ready.filter((id) => poisonOn(state, id) === top);
  }
  const most = Math.max(0, ...ids.map((id) => state.cards[id]?.damage ?? 0));
  return ids.filter((id) => (state.cards[id]?.damage ?? 0) === most);
}

/** The character must be declared (it is one of the most damaged, so an exhausted one defends too). */
export function mustBeDeclared(state: ScenarioState, defenderId: string, cards: ReadonlyMap<string, PrintedCard>): boolean {
  return requiredDefenders(state, cards)?.includes(defenderId) === true;
}

/** Why a character may not defend this attack: it is not one of the characters that must defend it, or null. */
export function requiredDefenderReason(state: ScenarioState, defenderId: string, cards: ReadonlyMap<string, PrintedCard>): string | null {
  const must = requiredDefenders(state, cards);
  const how = state.pendingAttack?.mustDefend;
  return must != null && how != null && !must.includes(defenderId) ? mustDeclareReason(how) : null;
}
