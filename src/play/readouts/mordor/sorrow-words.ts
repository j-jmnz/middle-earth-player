// Rules: docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md (Table); ledger lines 22135:B:2, 22135:B:3, 22136:B:1, 22136:B:3. The words of The Land of Sorrow's top-bar dials (sorrow.ts beside them). Pure.

const who = (seats: number, seat: number): string => (seats > 1 ? `Player ${seat + 1}` : "you");

/** The Captives dial's limit words. */
export const captivesLimitWords = (): string => "3 Captives let stage 1B be defeated";

/** One Captive's line: who controls it, or the Camp that guards it. `owner` is the controlling seat (null: nobody), `camp` the Camp it lies at. */
export const captiveLine = (name: string, owner: number | null, camp: string | null, seats: number): string =>
  owner != null ? `${name}: ${seats > 1 ? `Player ${owner + 1} controls` : "you control"} this Captive.` : camp != null ? `${name}: guarded by ${camp}.` : `${name}: no player controls this Captive.`;

/** What a tap on the Captives dial says: how a Captive is freed and what losing one costs, then one line for each Captive. The dial shows the count and its limit words say the 3. */
export const captivesWords = (lines: readonly string[]): string => `Explore a Camp to free the Captive it guards. If a Captive leaves play, the players lose the game. ${lines.join(" ")}`;

/** The Raise dial's name. */
export const raiseName = (seats: number): string => (seats > 1 ? "Threat each player gains at the end of the round:" : "Threat you gain at the end of the round:");

/** What a tap on the Raise dial says: 1 for each Camp in the staging area. */
export const raiseWords = (camps: number, seats: number): string =>
  `At the end of the round ${seats > 1 ? "each player raises their threat" : "you raise your threat"} by ${camps}: 1 for each Camp in the staging area. A Camp leaves the staging area when it is explored.`;

/** The warning of a raise that takes a player to 50: names the player; the game is lost when no seat is left. */
export const raiseWarnWords = (seats: number, out: readonly number[], living: number): string => {
  const names = out.map((seat) => who(seats, seat));
  const end = out.length >= living ? ". The game is lost" : "";
  return seats <= 1 ? `The end of this round takes your threat to 50 and eliminates you${end}` : `The end of this round takes ${names.join(" and ")} to 50 and eliminates ${out.length === 1 ? "that player" : "them"}${end}`;
};

/** The Wardens dial's name. */
export const wardensName = "Wardens in play:";

/** The Wardens dial's limit words. */
export const wardensLimitWords = (): string => "Stage 2B cannot be defeated while a Warden is in play";

/** What a tap on the Wardens dial says: the Wardens in play with where each stands (or that none is), then the quest points of the stage. */
export const wardensWords = (lines: readonly string[], points: number, perPlayer: number): string =>
  `${lines.length === 0 ? "No Warden is in play, so stage 2B can be defeated." : `${lines.join(" ")} Stage 2B cannot be defeated while a Warden is in play.`} The stage needs ${points} quest points: its printed number and ${perPlayer > 1 ? `10 more for each of the ${perPlayer} players` : "10 more because you play alone"}.`;

/** One Warden's line: where it stands. `seat` is the player it is engaged with (null: the staging area). */
export const wardenLine = (name: string, seat: number | null, seats: number): string => (seat == null ? `${name}: in the staging area.` : `${name}: engaged with ${seats > 1 ? `Player ${seat + 1}` : "you"}.`);
