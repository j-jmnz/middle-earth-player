// Rules: alep.frostbite, mec108.time-x, rr.replacement-effects, rr.guarded, rr.winning-the-game (data/rules/entries.json); ledger lines 303084:A:2, 303085:A:1, 303085:A:2, 303087:A:1, 303088:A:1, 303100:B:2, 303100:B:3 (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Table).
// The words of The Gap of Rohan's table pieces (readouts/eorl/gap.ts). Every number is passed in from the engine's own reads; nothing here counts a thing or decides a rule.

export const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** The progress stage 4B must hold before the Escort can take damage (303100:B:2): the value of the stage's own condition. */
export const ESCORT_GATE = 6;
/** The counters at which the Time dial warms (near) and burns (critical): 3 or fewer, and the last one. */
export const TIME_NEAR = 3;
export const TIME_CRITICAL = 1;

export const TIME_LABEL = "Time";
export const TIME_TITLE = "Gálmód's time";
export const GATE_LABEL = "Escort";
export const GATE_TITLE = "Gálmód's Escort";

const rearguardsLine = (rearguards: number): string => `${plural(rearguards, "Dunlending Rearguard", "Dunlending Rearguards")} in the staging area ${rearguards === 1 ? "takes" : "each take"} 1 more at the end of the encounter phase.`;
const rearguardsWords = (rearguards: number): string => (rearguards > 0 ? ` ${rearguardsLine(rearguards)}` : "");

/** The dial's caption: the counters now. */
export const timeDiscWords = (counters: number): string => String(counters);
export const timeLimitWords = (printed: number): string => `Gálmód starts with ${printed}; each stage adds more`;

/** What the dial says always: the counters, when they leave and what the last one does (303084:A:2). */
export const timeNote = (counters: number, rearguards: number): string => `${plural(counters, "time counter", "time counters")} on Gálmód. 1 comes off at the end of each refresh phase.${rearguardsWords(rearguards)} The players lose when the last one leaves.`;

/** The lines of the dial's panel (the tap on the dial): the counters, when they leave, and what takes more. */
export const timeLines = (counters: number, rearguards: number): readonly string[] => [`${plural(counters, "time counter", "time counters")} on Gálmód.`, "1 comes off at the end of each refresh phase.", ...(rearguards > 0 ? [rearguardsLine(rearguards)] : [])];

/** The line at the foot of the panel while no warning says it: what the last counter does. */
export const timeLossFoot = "The players lose the game when the last time counter leaves Gálmód.";

/** The warning: the counters left, and what takes the next one (the refresh phase, or Dunlending Rearguard sooner). `sooner`: a Rearguard would empty Gálmód at the end of the encounter phase, before the refresh phase. */
export function timeWarning(counters: number, rearguards: number, sooner: boolean): string {
  if (sooner) return `${plural(counters, "time counter is", "time counters are")} left on Gálmód and ${plural(rearguards, "Dunlending Rearguard", "Dunlending Rearguards")} in the staging area will take ${rearguards === 1 ? "it" : "them"} at the end of the encounter phase. The players lose the game then.`;
  if (counters <= TIME_CRITICAL) return `The last time counter is on Gálmód. When it leaves, at the end of the refresh phase${rearguards > 0 ? " or by a Dunlending Rearguard" : ""}, the players lose the game.`;
  return `Only ${counters} time counters are left on Gálmód. The players lose the game when the last one leaves.`;
}

/** The Defeat note of a loss by Gálmód's last counter (303084:A:2). */
export const timeLossNote = "The last time counter left Gálmód: the players lose the game.";

/** The line the Victory sheet adds: Gálmód is free of encounters, so he is captured (303100:B:3). */
export const timeWinNote = "Gálmód is free of encounters: he is captured and the players win the game.";

/** The Frostbite pill of the main quest stage ("Frostbite 2"), spoken as what it does (alep.frostbite). */
export const frostbitePill = (value: number): { text: string; loses: false; speech: string; count: number; glyph: "frost" } => ({ text: `Frostbite ${value}`, loses: false, speech: `Frostbite ${value}: at the beginning of each round each player exhausts ${plural(value, "character", "characters")}`, count: value, glyph: "frost" });

/** The pill of a Snowbank: the progress on it against the 3 it needs to be explored. */
export const snowbankPill = (progress: number, needed: number): { text: string; loses: false; speech: string; progress: true } => ({ text: `${progress}/${needed}`, loses: false, speech: `${plural(progress, "progress", "progress")} of ${needed} on Snowbank`, progress: true });

export const frostbiteLine = (value: number): string => `Frostbite ${value}: at the beginning of each round each player exhausts ${plural(value, "ready character", "ready characters")} they control.`;

/** The preview of the stage that holds Frostbite (the stage's own printed lines stay under it). */
export const stageFrostbiteDetail = frostbiteLine;

/** Gálmód's preview: the counters, what takes them and whether the Escort still guards him (303084:A:2, 303100:B:3). */
export const galmodDetail = (counters: number, rearguards: number, guarded: boolean): string => `${timeNote(counters, rearguards)}${guarded ? " The Escort guards him: the players cannot advance, and win only when the Escort is destroyed and he is free." : ""}`;

/** Gálmód's Escort's preview: its guard, where damage goes and when it takes some (303085:A:1, 303085:A:2, 303100:B:2). */
export function escortDetail(copies: number, noDamage: boolean, progress: number): string {
  const guard = "Gálmód's Escort guards Gálmód, attacks each player in each combat phase and cannot leave the staging area unless it is destroyed.";
  const goes = copies > 0 ? ` Damage to it goes to ${plural(copies, "Snowbank", "Snowbanks")} in the staging area as progress first, 1 point at a time.` : "";
  const gate = noDamage ? ` It takes no damage until stage 4B holds ${ESCORT_GATE} progress (${progress} now).` : "";
  return `${guard}${goes}${gate}`;
}

/** The armed line of the Attack button on the Escort: what an attack that deals damage does now. Null when the damage lands as usual. */
export function escortAttackCaution(copies: number, noDamage: boolean, progress: number): string | null {
  if (copies > 0) return `Tap again: the damage goes to the ${copies === 1 ? "Snowbank" : "Snowbanks"} as progress`;
  if (noDamage) return `Tap again: no damage until stage 4B has ${ESCORT_GATE} progress (${progress} now)`;
  return null;
}

/** The result line of the attack readout against the Escort when the attack exceeds its Defense: the progress on the Snowbanks, or no damage yet. Null when the damage lands as usual. */
export function escortAttackReadout(copies: number, noDamage: boolean, progress: number, damage: number): string | null {
  if (damage <= 0) return null;
  if (copies > 0) return `${plural(damage, "progress", "progress")} on the ${copies === 1 ? "Snowbank" : "Snowbanks"}; the Escort takes none`;
  if (noDamage) return `No damage yet: stage 4B has ${progress} of ${ESCORT_GATE} progress`;
  return null;
}

/** The note the attackers sheet adds against the Escort: who splits the damage among several Snowbanks (the player whose attack it is). */
export const escortAttackNote = (copies: number, noDamage: boolean, progress: number, seats: number, seat: number): string | null => {
  if (copies > 1) return seats > 1 ? `Player ${seat + 1} chooses the Snowbank for each point.` : "You choose the Snowbank for each point.";
  return escortAttackCaution(copies, noDamage, progress) ? `The attack's damage does not reach the Escort yet.` : null;
};

/** The gate dial: the progress on stage 4B against the 6 the Escort needs before it takes damage. */
export const gateDiscWords = (progress: number): string => `${Math.min(progress, ESCORT_GATE)}/${ESCORT_GATE}`;
export const gateLimitWords = `${ESCORT_GATE} progress on stage 4B before the Escort takes damage`;
export const gateWords = (progress: number, noDamage: boolean): string => (noDamage ? `Stage 4B holds ${progress} of ${ESCORT_GATE} progress: Gálmód's Escort takes no damage yet.` : `Stage 4B holds ${progress} progress: Gálmód's Escort can take damage.`);
export const gateNearWords = (progress: number): string => `Gálmód's Escort takes no damage until stage 4B holds ${ESCORT_GATE} progress (${progress} now).`;

/** A Snowbank's preview: where progress goes while its text is on (303088:A:1), its Quest Action, and the progress it holds. */
export function snowbankDetail(progress: number, needed: number, active: boolean, blank: boolean): string {
  const held = `${progress} of ${needed} progress.`;
  if (blank) return `${held} Its text is blank: progress goes on the quest card and the active location as usual. The Escort's damage still goes to it.`;
  const where = active ? "It is the active location: progress that would go on the active location goes on a Snowbank instead (not on this card by questing)." : "Progress that would go on the quest card or the active location goes on a Snowbank instead.";
  return `${held} ${where} It is explored at ${needed}; the progress beyond is lost.`;
}

/** What took the counters: the Dunlending Rearguards in the staging area at the end of the encounter phase, the refresh phase, or something else (a card). */
export type TimeCause = { kind: "rearguard"; count: number } | { kind: "refresh" } | { kind: "other" };

/** The beat of the time counters on Gálmód, under his name: what took them or that they came on, and how many are left. */
export function timeBeat(before: number, after: number, cause: TimeCause = { kind: "other" }): { tone: "good" | "bad"; line: string } {
  const change = after - before;
  const left = after === 0 ? "none left" : `${after} left`;
  if (change > 0) return { tone: "good", line: `${plural(change, "time counter", "time counters")} added: ${left}` };
  const counters = plural(-change, "time counter", "time counters");
  if (cause.kind === "rearguard") return { tone: "bad", line: `${cause.count === 1 ? "Dunlending Rearguard" : "Dunlending Rearguards"} took ${counters}: ${left}` };
  if (cause.kind === "refresh") return { tone: "bad", line: `Refresh: ${counters} off: ${left}` };
  return { tone: "bad", line: `${counters} off: ${left}` };
}

/** What Frostbite exhausted for one seat ("Player 2 exhausted Boromir and Eowyn"; "Boromir and Eowyn were exhausted" in a solo game). */
export function frostbiteLineOf(seats: number, seat: number, names: readonly string[]): string {
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : (names[0] ?? "");
  return seats > 1 ? `Player ${seat + 1} exhausted ${list}` : `${list} ${names.length > 1 ? "were" : "was"} exhausted`;
}

/** A card found in the encounter deck, discard pile or victory display and attached to the main quest. */
export const attachedLine = (name: string): string => `${name} was attached to the main quest`;
