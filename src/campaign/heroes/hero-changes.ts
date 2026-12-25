// Whether a seat may change its logged heroes for the ones it brings (docs/brief.md, Campaign): the refusals of steps 1 and 2 of the Campaign Setup
// Checklist (src/campaign/checklist.ts), which counts the changes and their +1. Rules: ltp.fellowship-of-heroes, rr.fellowship-of-heroes; 142019:A:2. Pure.
import { freedBy, seatWhoseHeroes, type ChecklistSaga } from "../checklist-saga.ts";
import { MOST_HEROES } from "../loadout.ts";

export type HeroChange = {
  seat: number;
  saga: ChecklistSaga;
  // The heroes the log lists, by seat, and the ones the seats bring this scenario.
  logs: readonly (readonly string[])[];
  tables: readonly (readonly string[])[];
  fallen: ReadonlySet<string>;
  // The campaign card waives the +1 penalty.
  waived: boolean;
  // The seat's heroes as `sagaSeat` splits them, and all the heroes it plays but the granted one.
  lost: readonly string[];
  loggedPlayers: readonly string[];
  playersNow: readonly string[];
  playing: readonly string[];
  // The most starting heroes the seat's deck allows, the Ring-bearer not counted (LoadoutSeat `heroLimit`); absent for three.
  limit?: number | undefined;
  // A Fellowship-sphere hero, who takes none of those places.
  isRingBearer: (code: string) => boolean;
  name: (code: string) => string;
};

/** Why the seat may not make its hero changes, a line each; none when it may. */
export function heroChangeErrors(change: HeroChange): string[] {
  if (change.waived) return isFull(change) || leavesUnfilled(change).length === 0 ? [] : [mustStart(change, goneFrom(change))];
  return tradeErrors(change, droppedAlive(change));
}

/**
 * The living heroes who leave the log with fewer new heroes in their places, where a free change allows it: "each player may change hero cards he controls
 * without incurring the +1 threat penalty" (142019:A:2) is any number of heroes, also for ones another seat's log lists, but each living hero who starts in no
 * seat needs a new hero in their place, so no seat plays fewer to lower its threat (ruling 2.93). A fallen or a lost hero's place may stay empty, and so may a place the seat's
 * new deck does not have: a four-hero contract given up, or a contract of one or two heroes taken.
 */
export function leavesUnfilled(change: HeroChange): string[] {
  const gone = change.waived ? goneFrom(change) : [];
  return gone.length > addedBy(change).length ? gone : [];
}

function droppedAlive({ loggedPlayers, playersNow, fallen }: HeroChange): string[] {
  return loggedPlayers.filter((code) => !playersNow.includes(code) && !fallen.has(code));
}

function goneFrom(change: HeroChange): string[] {
  return droppedAlive(change).filter((code) => !change.tables.some((heroes) => heroes.includes(code)));
}

// The seat plays as many heroes as its deck allows.
function isFull({ playersNow, isRingBearer, limit }: HeroChange): boolean {
  return playersNow.filter((code) => !isRingBearer(code)).length >= (limit ?? MOST_HEROES);
}

function addedBy({ loggedPlayers, playersNow }: HeroChange): string[] {
  return playersNow.filter((code) => !loggedPlayers.includes(code));
}

function mustStart({ seat, name }: HeroChange, heroes: readonly string[]): string {
  return `Seat ${seat + 1}: ${heroes.map(name).join(", ")} is listed in the Campaign Log and must start unless traded for a new hero`;
}

// The same heroes every scenario, with two exceptions (ltp.fellowship-of-heroes): a fallen hero may be replaced, and a player may trade 1 hero for a new
// one. A hero still alive is never left out without that trade.
function tradeErrors(change: HeroChange, dropped: readonly string[]): string[] {
  const { seat, saga, logs, fallen, lost, loggedPlayers, playersNow, playing, name } = change;
  const added = addedBy(change);
  const droppedFallen = loggedPlayers.filter((code) => fallen.has(code) && !playersNow.includes(code)).length;
  const trades = Math.max(0, added.length - droppedFallen - freedBy(lost, added));
  // Decks picked in each other's places play the heroes another seat's log lists: say so, not that the seat traded them all.
  const otherSeat = trades > 1 ? seatWhoseHeroes(saga, logs, seat, playing, fallen) : -1;
  if (otherSeat >= 0) return [`Seat ${seat + 1} has the heroes the Campaign Log lists for seat ${otherSeat + 1}. Give each seat the deck with its logged heroes`];
  const errors = dropped.length > trades ? [mustStart(change, dropped)] : [];
  const living = loggedPlayers.filter((code) => !fallen.has(code));
  if (trades > 1) errors.push(`Seat ${seat + 1}: a player may trade only 1 hero between scenarios${living.length > 0 ? `, and the Campaign Log lists ${living.map(name).join(", ")} for this seat` : ""}`);
  return errors;
}
