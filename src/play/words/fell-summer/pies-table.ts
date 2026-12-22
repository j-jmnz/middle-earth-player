// The sentences of Pies for the Party's table (docs/scenarios/fell-summer/pies-for-the-party.md, Table): the Food marks on the seat dials, the Time dial, what an attack or a shadow choice costs in Food, the stat a
// character attacks with and the two questions the engine asks over its Food verbs. Plain strings from numbers the readouts read (../../readouts/fell-summer/pies.ts). Pure.

export const player = (seat: number): string => `Player ${seat + 1}`;
const tokens = (count: number): string => `${count} Food token${count === 1 ? "" : "s"}`;
/** "you discard" solo, "Player 2 discards" two-handed. */
const who = (seat: number | null, you: string, they: string): string => (seat == null ? `you ${you}` : `${player(seat)} ${they}`);

export const markLabel = (seat: number | null, count: number): string => (seat == null ? `Food ${count}` : `P${seat + 1} · Food ${count}`);
export const markShort = (seat: number | null, count: number): string => (seat == null ? `Food ${count}` : `P${seat + 1} Food ${count}`);

export function markNote(food: string, seat: number | null, count: number, anyLoses: boolean): string {
  const held = `${tokens(count)} on ${seat == null ? "your" : `${player(seat)}'s`} ${food}.`;
  return anyLoses ? `${held} Any Food token discarded now loses the game.` : `${held} When the last one is discarded, ${seat == null ? "you are eliminated" : `${player(seat)} is eliminated`}.`;
}

export const markWarning = (seat: number | null, count: number, anyLoses: boolean): string =>
  anyLoses ? "any discarded Food token loses the game" : count <= 1 ? `the next discarded Food token eliminates ${seat == null ? "you" : player(seat)}` : `2 Food tokens left for ${seat == null ? "you" : player(seat)}`;

export const timeNote = (count: number): string =>
  count === 0 ? "No time counters left: at the start of the next round the players advance to stage 2." : `${count} time counter${count === 1 ? "" : "s"} left on stage 1. At the start of a round with none, the players advance to stage 2.`;

export const timeWarning = (count: number): string => (count === 0 ? "stage 2 begins next round" : `${count} time counter${count === 1 ? "" : "s"} left before stage 2`);

/** Why a Food discard is dangerous now: it loses the game, or it is the seat's last token. `seat` null: one player is left. */
export function foodCaution(seat: number | null, lost: boolean): string {
  if (lost) return "Tap again: a Food token is discarded and the game is lost";
  return seat == null ? "Tap again: your last Food token is discarded and the game is lost" : `Tap again: ${player(seat)}'s last Food token is discarded and ${player(seat)} is eliminated`;
}

export const insteadSuffix = " · 1 Food instead";
export const shieldSuffix = (hero: string): string => ` · 1 damage on ${hero} instead`;
export const extraSuffix = " · 1 Food";
export const insteadDock = (seat: number | null, food: string): string => `; ${who(seat, "discard", "discards")} 1 token from ${food} instead`;
export const shieldDock = (hero: string): string => `; ${hero} takes 1 damage instead and Protector of the Pies is discarded`;
export const extraDock = (seat: number | null, food: string): string => `; ${who(seat, "discard", "discards")} 1 token from ${food}`;
export const heroFalls = (hero: string, lost: boolean): string => (lost ? `Tap again: ${hero} falls and the game is lost` : `Tap again: ${hero} is destroyed`);

export const rascalsNote = (seat: number | null): string => ` If it would damage ${seat == null ? "your character" : `a character of ${player(seat)}`}, ${who(seat, "discard", "discards")} 1 Food token instead.`;
export const hankeringNote = (seat: number | null): string => ` If this attack deals damage, ${who(seat, "discard", "discards")} 1 Food token and Hankering Hobbit is discarded.`;

export const STAT_NOTES = {
  willpower: "Characters attacking it use Willpower, not Attack.",
  defense: "Characters attacking it use Defense, not Attack.",
  hitPoints: "Characters attacking it use printed hit points, not Attack: damage is not taken off.",
} as const;

export const refillPrompt = (count: number): string => `Both players have ${tokens(count)}. Choose who places 1 Food token and reveals an encounter card.`;
export const exchangePrompt = (solo: boolean): string =>
  solo ? "Waymeet Market was explored. You may exchange your Food objective for a random set-aside one. Its tokens move to the new card." : "Waymeet Market was explored. Choose whether the two players exchange Food objectives. Tokens move with each card.";
export const holds = (food: string, count: number): string => `${food}, ${count} token${count === 1 ? "" : "s"}`;
export const EXCHANGE_NONE = "Keep the Food objectives";
export const EXCHANGE_NONE_SOLO = "Keep your Food objective";
export const EXCHANGE_PAIR = "Players 1 and 2 exchange";
export const EXCHANGE_SWAP = "Take a random set-aside Food";
export const swapDetail = (food: string, count: number): string => `${food} is set aside. Its ${tokens(count)} move to the new card.`;
export const pairDetail = (one: string, other: string): string => `Player 1 gets ${other}. Player 2 gets ${one}.`;
