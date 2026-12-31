// The other player of a two-handed game, for the window beside their dial (docs/design-system-table.md, The other player's window): who it is and which of their cards the window
// draws. Both seats are one player's, so nothing here is hidden from them. Pure, and a view only: who acts, picks and pays is `actingSeat` (selectors.ts).
import { modifiedStat } from "../../../rules/core/keywords.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

import { avatarStats, type AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import { actingSeat, hidesFace, isDead } from "../../store/selectors.ts";
import type { ReduceContext } from "../../store/store.ts";

/** The table a window can open at: local, with two players' seats. The Bree-landers' seat is no player's (alep.bree-landers-player). */
export type TwoSeats = { mySeat: number | null; spectating: boolean };

/** The two players' seats of a local two-handed game, or null at any other table (solo, online, three seats). */
export function playerSeats(game: ScenarioState, at: TwoSeats): readonly [number, number] | null {
  if (at.mySeat != null || at.spectating) return null;
  const seats = Array.from({ length: game.seatCount }, (_, seat) => seat).filter((seat) => seat !== game.ally);
  const [first, second] = seats;
  return seats.length === 2 && first != null && second != null ? [first, second] : null;
}

/**
 * The two seats the table can show side by side (docs/design-system-table.md, Both players): a local two-handed game with no third seat at the table (the Bree-landers') and one staging area, since the halves
 * share it. A player out of the game keeps their half.
 */
export function bothSeats(game: ScenarioState, at: TwoSeats): readonly [number, number] | null {
  return game.ally != null || game.separate === true ? null : playerSeats(game, at);
}

/** The player who is not asked now: null at a table that has no window, while the Bree-landers' seat is asked, and once that player is out of the game. */
export function otherSeat(game: ScenarioState, at: TwoSeats): number | null {
  const seats = playerSeats(game, at);
  const acting = actingSeat(game);
  if (!seats?.includes(acting)) return null;
  const other = seats[0] === acting ? seats[1] : seats[0];
  return game.seats[other]?.eliminated === true ? null : other;
}

export type SeatCast = { enemies: readonly string[]; characters: readonly string[] };

const CHARACTERS: ReadonlySet<AvatarStats["master"]> = new Set(["hero", "ally", "objectiveHero", "objectiveAlly"]);

/** The cards of a seat the window draws: the enemies engaged with it, then its heroes and the other characters it controls, in the table's order. A character in a fight stays in its place. */
export function castOf(game: ScenarioState, ctx: ReduceContext, seat: number): SeatCast {
  const owner = game.seats[seat];
  if (!owner) return { enemies: [], characters: [] };
  const characters = [...owner.heroes, ...owner.play].filter((id) => {
    if (game.cards[id]?.host != null) return false;
    const stats = avatarStats(game, ctx, id);
    return stats != null && CHARACTERS.has(stats.master);
  });
  return { enemies: owner.engaged.filter((id) => game.cards[id] != null), characters };
}

/** The number the window's chip shows: an enemy's Attack, a character's Defense, as the engine reads it now. A Reanimated Dead lies facedown and attacks as printed for it, so it has one; no other facedown card does. */
export function windowStat(game: ScenarioState, ctx: ReduceContext, cardId: string, enemy: boolean): number | null {
  const card = game.cards[cardId];
  if (!card || (hidesFace(card) && !isDead(card))) return null;
  if (!enemy && avatarStats(game, ctx, cardId)?.stats.some((one) => one.stat === "defense") !== true) return null;
  return modifiedStat(game, card, enemy ? "attack" : "defense", ctx.cards);
}
