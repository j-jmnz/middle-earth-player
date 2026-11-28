// Rules: rr.engaged, rr.resources, rr.the-letter-x, rr.cannot (data/rules/entries.json); ledger lines 22037:A:3, 22038:A:1, 22042:A:1, 22050:B:1, 22051:B:1, 22052:B:1, 22053:B:1 (docs/scenarios/vengeance-of-mordor/the-city-of-ulfast.md, Table).
// The words of The City of Ulfast's top-bar dials, seat marks and City Guard's preview (ulfast.ts beside them). Pure.
import { listAnd, plural } from "../../words/list.ts";

const who = (seatCount: number, seat: number): string => (seatCount > 1 ? `Player ${seat + 1}` : "you");

/** The Cost dial's note: City Guard's engagement cost now, the resources on the stage that take 5 off each and X, and whom it is considered engaged with. */
export const costWords = (cost: number, resources: number, engaged: readonly string[], locked: boolean): string => {
  const withWho = engaged.length > 0 ? `City Guard is considered engaged with ${listAnd(engaged)}: it attacks them in the combat phase, and only they declare attackers against it.` : "City Guard is considered engaged with no player.";
  const lock = locked ? " Guarded Archway bars them from reducing their threat." : "";
  return `City Guard's engagement cost is ${cost} now. The stage holds ${plural(resources, "resource")}, each taking 5 off, and X is ${resources + 1}: City Guard's Threat, Ulfast Sentry's Attack and the raise of Streets of Ulfast and Patrolling the Streets. A player whose threat is ${cost} or more is considered engaged with it.${lock} ${withWho}`;
};

export const costLimitWords = (cost: number): string => `A threat of ${cost} or more engages City Guard`;

/** The Damage dial's note: City Guard's damage against what its stage B lets it have. */
export const damageWords = (damage: number, ceiling: number, hitPoints: number): string =>
  `City Guard has ${damage} damage. Stage B stops it taking more than ${ceiling}. It is defeated, and the players win on stage 4B, at ${hitPoints} hit points.`;

export const damageLimitWords = (ceiling: number): string => `Stage B stops City Guard at ${ceiling} damage`;

/** The seat mark: "P1 · In" while that player's threat reaches City Guard's engagement cost, else "P1 · +n" with n the threat still to gain; solo "Guard In". */
export const guardMarkLabel = (seat: number | null, engaged: boolean, gap: number): string => `${seat == null ? "Guard" : `P${seat + 1} ·`} ${engaged ? "In" : `+${gap}`}`;

export const guardMarkWords = (seatCount: number, seat: number, engaged: boolean, threat: number, cost: number): string =>
  engaged ? `${who(seatCount, seat)} are considered engaged with City Guard: threat ${threat}, engagement cost ${cost}.` : `${who(seatCount, seat)} are not engaged with City Guard: threat ${threat}, engagement cost ${cost}, ${cost - threat} more to reach it.`;

/** City Guard's preview line: its engagement cost now and whom it is engaged with. */
export const guardCardWords = (cost: number, engaged: readonly string[]): string =>
  `Engagement cost ${cost} now, after the resources on the stage and the cards on it. ${engaged.length > 0 ? `It is considered engaged with ${listAnd(engaged)}, so it stays in the staging area and attacks them in the combat phase.` : "No player's threat reaches it."}`;
