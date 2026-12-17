// What the dock says when the table refuses a move of the player's (docs/architecture.md, Online session, The screens): the room's reason as one sentence that names what was not done and why. Pure.

const WORDS: Readonly<Record<string, string>> = {
  stale: "The other player moved first, so your move was not sent. Try it again.",
  spectator: "You are watching, so you cannot make a move.",
  not_seated: "You have no seat at this table, so you cannot make a move.",
  stopped: "The table has stopped, so it takes no more moves.",
  repair: "The table is being repaired, so it takes no moves now.",
  over: "The game is over, so it takes no more moves.",
  log_full: "The game is too long for the table, so it takes no more moves.",
  rate: "You sent moves too fast, so the table did not take that one. Wait a moment.",
  too_big: "That move is too big for the table, so it was not sent.",
  not_allowed: "The table does not allow that now, so it was not done.",
  no_proposal: "There is no request to answer now.",
  proposal_open: "A request is open already, so you cannot make another.",
  given: "The seat was given already.",
  not_absent: "The other player is back, so the seat is not free.",
  not_stopped: "The table has not stopped. You cannot go on alone.",
  no_change: "That is how it is set already, so nothing changed.",
};

/** The sentence for a refusal of a move; a reason this build does not know is named in brackets. */
export const refusedWords = (reason: string): string => WORDS[reason] ?? `The table did not take that move (${reason}).`;
