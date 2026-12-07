// Rules: rr.damage, hrd.current-quest, mec108.time-x (data/rules/entries.json); ledger lines 300059:A:1, 300059:A:2, 300070:A:1, 300070:A:2, 300070:B:1, 300070:B:2, 300088:B:2, 300089:B:1, 300089:B:2, 300089:B:4, 300090:B:4, 300037:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Table).
// The words of the pieces The Battle for the Beacon holds on the table (beacon.ts beside it). Pure.
const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** The dial of the Beacon: its damage against its hit points, 2 and 3 for each player; the damage that reaches them loses the game. */
export const beaconLimitWords = (hitPoints: number): string => `${hitPoints} damage lose the game: 2 hit points and 3 for each player`;

export function beaconWords(damage: number, hitPoints: number, controlled: boolean): string {
  const left = Math.max(0, hitPoints - damage);
  return `Erelas Beacon has ${damage} damage of ${hitPoints} hit points, ${plural(left, "hit point", "hit points")} left. It is never destroyed: the players lose when its damage reaches ${hitPoints}. ${controlled ? CONTROL_PLAYERS : CONTROL_DUNLENDINGS}`;
}

export function beaconNearWords(damage: number, hitPoints: number, incoming: number): string {
  const left = Math.max(0, hitPoints - damage);
  const coming = incoming > 0 ? ` ${incoming} more damage is due this round.` : "";
  return `Erelas Beacon has ${plural(left, "hit point", "hit points")} left.${coming}`;
}

export function beaconLostWords(damage: number, hitPoints: number, incoming: number): string {
  return `${incoming} damage due this round reaches the ${hitPoints - damage} hit points Erelas Beacon has left: the players lose unless Defend the Beacon cancels it.`;
}

export const CONTROL_DUNLENDINGS = "The Dunlendings control the beacon (Reclaim the Beacon shows).";
export const CONTROL_PLAYERS = "The players control the beacon (Defend the Beacon shows).";

/** The disc of the control dial: the side that holds the beacon. */
export const controlWord = (players: boolean): string => (players ? "Players" : "Foes");

export const controlLimitWords = (limit: number, players: boolean): string => (players ? `At most ${limit} progress` : `${limit} progress flips it to Defend the Beacon`);

export function controlWords(progress: number, limit: number, players: boolean, loses: string | null): string {
  const base = players
    ? `Defend the Beacon holds ${progress} of at most ${limit} progress: the players control the beacon. At 0 progress it flips back to Reclaim the Beacon. Progress above ${limit} is not placed.`
    : `Reclaim the Beacon holds ${progress} of ${limit} progress: the Dunlendings control the beacon. At ${limit} it flips to Defend the Beacon and keeps its progress. Progress above ${limit} is not placed.`;
  return loses ? `${base} ${loses}` : base;
}

export const controlLoseNowWords = "The Dunlendings control the beacon, so the players lose at once (Hold the Hilltop).";
export const controlLoseRoundWords = "The Dunlendings control the beacon: the players lose at the end of the round (The Last Push).";

/** The Time dial of stage 2B: a counter comes off at the end of each refresh phase; the Beacon takes 1 damage at the end of each round (2 with 3 or more players), and with none left the players advance. */
export function timeWords(counters: number, damage: number): string {
  return counters > 0 ? `${plural(counters, "time counter", "time counters")} left on Hold the Hilltop. One comes off at the end of each refresh phase, and Erelas Beacon takes ${damage} damage at the end of each round. With none left the players advance to The Last Push.` : "No time counters are left on Hold the Hilltop: the players advance to The Last Push at the end of this round.";
}

/** The Surprise Attack dial: the next enemy engaged this round. */
export const SURPRISE_WORD = "Next";
export const SURPRISE_NOTE = "Surprise Attack: the next enemy engaged with a player this round, by any means, takes no damage this round and returns to the staging area after it attacks. The mark lapses at the end of the round.";

/** The pill on an enemy Surprise Attack marked. */
export const SURPRISE_MARK = "No harm";
export const SURPRISE_SPEECH = "Surprise Attack: it takes no damage this round and returns to the staging area after its attack";

/** The line of the quest result while stage 1B is held back by Reclaim the Beacon. */
export const stageHeldWords = (progress: number): string => `Battle for the Hill holds ${progress} progress until the players control the beacon: it cannot be defeated while Reclaim the Beacon shows`;
