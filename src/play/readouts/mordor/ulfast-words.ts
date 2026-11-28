// Rules: rr.engaged, rr.resources, rr.the-letter-x, rr.cannot, rr.modifiers (data/rules/entries.json); ledger lines 22037:A:3, 22038:A:1, 22042:A:1, 22050:B:1, 22051:B:1, 22052:B:1, 22053:B:1 (docs/scenarios/vengeance-of-mordor/the-city-of-ulfast.md, Table).
// The words of The City of Ulfast's top-bar dials, seat marks and City Guard's preview (ulfast.ts beside them). Pure.
import { listAnd, plural } from "../../words/list.ts";

/** A seat as the words name it: "you" in a solo game, else "Player 1". */
export const who = (seatCount: number, seat: number): string => (seatCount > 1 ? `Player ${seat + 1}` : "you");

// The players City Guard is considered engaged with, with the verb forms their number needs ("you are", "Player 1 is", "Player 1 and Player 2 are").
const group = (seatCount: number, seats: readonly number[]) => {
  const names = listAnd(seats.map((seat) => who(seatCount, seat)));
  const many = seatCount === 1 || seats.length > 1;
  return { names, are: many ? "are" : "is", declare: many ? "declare" : "declares", their: seatCount === 1 ? "your" : "their" };
};

/** Where the engagement cost comes from: the printed cost and each card's change, "45 printed, -15 Searching for Ulchor, +20 Crowded Market". `parts` are the changes as "+20 Crowded Market". */
export const costParts = (printed: number, parts: readonly string[]): string => [`${printed} printed`, ...parts].join(", ");

const floorWords = (cost: number): string => (cost === 0 ? " It cannot go below 0." : "");

/** The Cost dial's note: City Guard's engagement cost now and where it comes from, whom it is considered engaged with (and what Guarded Archway bars them from), the resources on the stage that take 5 off each and X. */
export const costWords = (cost: number, source: string, resources: number, seatCount: number, engaged: readonly number[], locked: boolean): string => {
  const them = group(seatCount, engaged);
  const withWho = engaged.length > 0 ? `City Guard is considered engaged with ${them.names}: it attacks ${engaged.length > 1 ? "them" : them.names} in the combat phase, and only ${them.names} ${them.declare} attackers against it.` : "City Guard is considered engaged with no player.";
  const lock = locked && engaged.length > 0 ? ` Guarded Archway bars ${them.names} from reducing ${them.their} threat.` : "";
  return `City Guard's engagement cost is ${cost} now (${source}).${floorWords(cost)} A player whose threat is ${cost} or more is considered engaged with it. ${withWho}${lock} The stage holds ${plural(resources, "resource")}, each taking 5 off, and X is ${resources + 1}, 1 more than the resources on the main quest: City Guard's Threat, Ulfast Sentry's Attack and the raise of Streets of Ulfast and Patrolling the Streets.`;
};

export const costLimitWords = (cost: number): string => `A threat of ${cost} or more engages City Guard`;

/** The Damage dial's note: City Guard's damage against what its stage B lets it have, and what the hit points decide. */
export const damageWords = (damage: number, ceiling: number, hitPoints: number): string =>
  `City Guard has ${damage} damage. Stage B stops it taking more than ${ceiling}. At ${hitPoints} damage it is defeated; on stage 4B that wins the game.`;

export const damageLimitWords = (ceiling: number): string => `Stage B stops City Guard at ${ceiling} damage`;

/** The seat mark: "P1 · In" while that player's threat reaches City Guard's engagement cost, else "P1 · Out"; solo "Guard In" or "Guard Out". The threat still to gain is in the note: "Out 7" does not fit a caption. */
export const guardMarkLabel = (seat: number | null, engaged: boolean): string => `${seat == null ? "Guard" : `P${seat + 1} ·`} ${engaged ? "In" : "Out"}`;

export const guardMarkWords = (seatCount: number, seat: number, engaged: boolean, threat: number, cost: number): string => {
  const them = group(seatCount, [seat]);
  return engaged ? `${them.names} ${them.are} considered engaged with City Guard: threat ${threat}, engagement cost ${cost}.` : `${them.names} ${them.are} not engaged with City Guard: threat ${threat}, engagement cost ${cost}, ${cost - threat} more to reach it.`;
};

/** City Guard's preview line: its engagement cost now and where it comes from, X, whom it is engaged with and what Guarded Archway bars. */
export const guardCardWords = (cost: number, source: string, resources: number, seatCount: number, engaged: readonly number[], locked: boolean): string => {
  const them = group(seatCount, engaged);
  const withWho = engaged.length > 0 ? `It is considered engaged with ${them.names}, so it stays in the staging area and attacks ${engaged.length > 1 ? "them" : them.names} in the combat phase.` : "No player's threat reaches it.";
  const lock = locked && engaged.length > 0 ? ` Guarded Archway bars ${them.names} from reducing ${them.their} threat.` : "";
  return `Engagement cost ${cost} now (${source}).${floorWords(cost)} X is ${resources + 1}. ${withWho}${lock}`;
};
