// Rules: rr.damage, hrd.current-quest, mec108.time-x (data/rules/entries.json); ledger lines 300059:A:1, 300059:A:2, 300070:A:1, 300070:A:2, 300070:B:1, 300070:B:2, 300088:B:2, 300089:B:1, 300089:B:2, 300089:B:4, 300090:B:4, 300037:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Table).
// The words of the pieces The Battle for the Beacon holds on the table (beacon.ts beside it). Pure.
export const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** The disc of the Beacon dial: the damage against the hit points; its caption is "Beacon". */
export const beaconDiscWords = (damage: number, hitPoints: number): string => `${damage}/${hitPoints}`;

export const beaconLimitWords = (hitPoints: number): string => `${hitPoints} damage lose the game: 2 hit points and 3 for each player`;

export const DEFEND = "Defend the Beacon";
export const RECLAIM = "Reclaim the Beacon";

export const CONTROL_DUNLENDINGS = `The Dunlendings control the beacon (${RECLAIM} shows).`;
export const CONTROL_PLAYERS = `The players control the beacon (${DEFEND} shows).`;

/** What the damage due this round is made of, "2 (1 for each of 2 enemies in the staging area at the end of the combat phase, 1 from Wooden Barricade, 1 at the end of the round from Hold the Hilltop)", or "none". */
export function dueWords(enemies: number, barricades: number, hilltop: number): string {
  const parts = [
    enemies > 0 ? `${plural(enemies, "enemy", "enemies")} in the staging area at the end of the combat phase` : null,
    barricades > 0 ? `${barricades === 1 ? "Wooden Barricade" : `${barricades} Wooden Barricades`} at the end of the combat phase` : null,
    hilltop > 0 ? `Hold the Hilltop at the end of the round` : null,
  ].filter((part) => part != null);
  const total = enemies + barricades + hilltop;
  return total === 0 ? "none" : `${total} (${parts.join(", ")})`;
}

/** The panel of the Beacon dial: its damage, what is left, the damage due this round and who holds the beacon. */
/** A panel line without its closing period: the panel reads the lines as one run of text. */
const bare = (line: string): string => line.replace(/\.$/, "");

export function beaconLines(damage: number, hitPoints: number, due: string, controlled: boolean): readonly string[] {
  const left = Math.max(0, hitPoints - damage);
  return [`Damage: ${damage} of ${hitPoints} hit points`, `Hit points left: ${left}`, `Damage due this round: ${due}`, controlled ? CONTROL_PLAYERS : CONTROL_DUNLENDINGS].map(bare);
}

/** The foot of the Beacon's panel: the Beacon is never destroyed, the loss waits for Defend the Beacon's Response. */
export const beaconFoot = (hitPoints: number): string => `Erelas Beacon is never destroyed: the players lose when its damage reaches ${hitPoints}, once ${DEFEND} has had its chance to cancel the damage.`;

export function beaconNearWords(damage: number, hitPoints: number, incoming: number): string {
  const left = Math.max(0, hitPoints - damage);
  const coming = incoming > 0 ? ` ${incoming} more damage is due this round.` : "";
  return `Erelas Beacon has ${plural(left, "hit point", "hit points")} left.${coming}`;
}

export function beaconLostWords(damage: number, hitPoints: number, incoming: number): string {
  return `${incoming} damage due this round reaches the ${hitPoints - damage} hit points Erelas Beacon has left: the players lose unless ${DEFEND} cancels it.`;
}

/** The caption and the number on the disc of the Control dial: "Foes" or "Ours", and the side quest's progress against X. */
export const controlCaption = (players: boolean): string => (players ? "Ours" : "Foes");
export const controlDiscWords = (progress: number, limit: number): string => `${progress}/${limit}`;

export const controlLimitWords = (limit: number, players: boolean): string => (players ? `At most ${limit} progress` : `${limit} progress flips it to ${DEFEND}`);

/** What who holds the beacon means on this stage (300088:B:2, 300089:B:4, 300090:B:4), or null where no stage line reads it. Stage 2B loses at once, stage 3B at the end of the round. */
export function controlMeaning(stage: "1" | "2" | "3" | null, players: boolean): string | null {
  if (stage === "1") return players ? "Battle for the Hill can be defeated." : `Battle for the Hill cannot be defeated until ${DEFEND} shows.`;
  if (stage === "2") return players ? `Hold the Hilltop: if ${RECLAIM} shows, the players lose at once.` : `Hold the Hilltop: the players lose at once, unless ${DEFEND} cancels it.`;
  if (stage === "3") return players ? "The Last Push: the players win at the end of the round, with Defend the Beacon showing." : `The Last Push: the players lose at the end of the round.`;
  return null;
}

/** The warning on the Control dial while the Dunlendings hold the beacon on stage 2B or 3B. */
export const controlLoseNowWords = `The Dunlendings control the beacon, so the players lose at once (Hold the Hilltop).`;
export const controlLoseRoundWords = "The Dunlendings control the beacon: the players lose at the end of the round (The Last Push).";

/** The panel of the Control dial. */
export function controlLines(side: string, progress: number, limit: number, players: boolean, meaning: string | null): readonly string[] {
  const rule = players ? `Progress above ${limit} is not placed. With none left it flips back to ${RECLAIM}, and the Dunlendings control the beacon.` : `At ${limit} it flips to ${DEFEND} and keeps its progress. Progress above ${limit} is not placed.`;
  return [`${side}: ${progress} of ${limit} progress`, players ? CONTROL_PLAYERS : CONTROL_DUNLENDINGS, rule, ...(meaning ? [meaning] : [])].map(bare);
}

/** The Time dial of stage 2B: a counter comes off at the end of each refresh phase; the Beacon takes 1 damage at the end of each round (2 with 3 or more players), and with none left the players advance. */
export function timeWords(counters: number, damage: number): string {
  return counters > 0 ? `${plural(counters, "time counter", "time counters")} left on Hold the Hilltop. One comes off at the end of each refresh phase, and Erelas Beacon takes ${damage} damage at the end of each round. With none left the players advance to The Last Push.` : "No time counters are left on Hold the Hilltop: the players advance to The Last Push at the end of this round.";
}

/** The Surprise Attack mark on the first player's dial: the next enemy engaged this round. */
export const SURPRISE_LABEL = "Next";
export const SURPRISE_NOTE = "Surprise Attack: the next enemy engaged with a player this round, by any means, takes no damage this round and returns to the staging area after it attacks. The mark lapses at the end of the round.";

/** The pill on an enemy Surprise Attack marked: it takes no damage this round. */
export const SURPRISE_MARK = "No dmg";
export const SURPRISE_SPEECH = "Surprise Attack: it takes no damage this round and returns to the staging area after its attack";

/** The line of the quest result while stage 1B is held back by Reclaim the Beacon. */
export const stageHeldWords = (progress: number): string => `Battle for the Hill holds ${progress} progress until the players control the beacon: it cannot be defeated while ${RECLAIM} shows`;

/** The amount rows of Defend the Beacon's Response (300070:B:3): what the tap leaves, and the cost of removing the last progress. */
export const cancelNote = `Removing the last progress flips ${DEFEND} back to ${RECLAIM}.`;
export const cancelRow = (amount: number, left: number): string => `Remove ${amount} progress (${left} left${left === 0 ? `, flips to ${RECLAIM}` : ""})`;
export function cancelCaution(stage: "1" | "2" | "3" | null): string | null {
  if (stage === "2") return `Tap again: ${DEFEND} flips back to ${RECLAIM} and the players lose at once`;
  if (stage === "3") return `Tap again: ${DEFEND} flips back to ${RECLAIM} and the players lose at the end of the round, unless they take the beacon back`;
  return null;
}

/** The row and the warning of a "Deal N damage to Erelas Beacon" branch that takes the Beacon to `after` of `hitPoints`. */
export const damageRow = (amount: number, after: number, hitPoints: number): string => `Deal ${amount} damage to Erelas Beacon (${Math.min(after, hitPoints)} of ${hitPoints} damage)`;
export const damageCaution = (cancels: boolean): string => `Tap again: the damage reaches the last hit point of Erelas Beacon and the players lose the game${cancels ? `, unless ${DEFEND} cancels it` : ""}`;

/** The clause on the row that keeps stage 1B as the current quest while Reclaim the Beacon shows. */
export const KEEP_HELD = "cannot be defeated while the Dunlendings control the beacon";
