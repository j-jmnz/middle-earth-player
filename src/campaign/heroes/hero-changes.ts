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
  const { fallen, loggedPlayers, playersNow } = change;
  const dropped = loggedPlayers.filter((code) => !playersNow.includes(code) && !fallen.has(code));
  const isPlayed = (code: string) => change.tables.some((heroes) => heroes.includes(code));
  return change.waived ? freeChangeErrors(change, dropped.filter((code) => !isPlayed(code))) : tradeErrors(change, dropped);
}

function addedBy({ loggedPlayers, playersNow }: HeroChange): string[] {
  return playersNow.filter((code) => !loggedPlayers.includes(code));
}

function mustStart({ seat, name }: HeroChange, heroes: readonly string[]): string {
  return `Seat ${seat + 1}: ${heroes.map(name).join(", ")} is listed in the Campaign Log and must start unless traded for a new hero`;
}

// "Each player may change hero cards he controls without incurring the +1 threat penalty" (142019:A:2): any number of heroes, also for ones another
// seat's log lists. A living hero who starts in no seat (`gone`) still needs a new hero in his place, so no seat plays fewer to lower its threat (Hall of Beorn's
// ruling 2.93); a fallen or a lost hero's place may stay empty, and so may a place the seat's new deck does not have (a four-hero contract given up).
function freeChangeErrors(change: HeroChange, gone: readonly string[]): string[] {
  const full = change.playersNow.filter((code) => !change.isRingBearer(code)).length >= (change.limit ?? MOST_HEROES);
  return !full && gone.length > addedBy(change).length ? [mustStart(change, gone)] : [];
}

// The same heroes every scenario, with two exceptions (ltp.fellowship-of-heroes): a fallen hero may be replaced, and a player may trade 1 hero for a new
// one. A hero still alive is never left out without that trade.
function tradeErrors(change: HeroChange, droppedAlive: readonly string[]): string[] {
  const { seat, saga, logs, fallen, lost, loggedPlayers, playersNow, playing, name } = change;
  const added = addedBy(change);
  const droppedFallen = loggedPlayers.filter((code) => fallen.has(code) && !playersNow.includes(code)).length;
  const trades = Math.max(0, added.length - droppedFallen - freedBy(lost, added));
  // Decks picked in each other's places play the heroes another seat's log lists: say so, not that the seat traded them all.
  const otherSeat = trades > 1 ? seatWhoseHeroes(saga, logs, seat, playing, fallen) : -1;
  if (otherSeat >= 0) return [`Seat ${seat + 1} has the heroes the Campaign Log lists for seat ${otherSeat + 1}. Give each seat the deck with its logged heroes`];
  const errors = droppedAlive.length > trades ? [mustStart(change, droppedAlive)] : [];
  const living = loggedPlayers.filter((code) => !fallen.has(code));
  if (trades > 1) errors.push(`Seat ${seat + 1}: a player may trade only 1 hero between scenarios${living.length > 0 ? `, and the Campaign Log lists ${living.map(name).join(", ")} for this seat` : ""}`);
  return errors;
}
