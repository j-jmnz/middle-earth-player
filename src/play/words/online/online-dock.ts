// What the dock says while the other player decides at an online table (docs/architecture.md, Online session, The screens; docs/brief.md, Screens): one line for each kind of window, with the player's name. The table
// holds no hand and no choice of the other player's, so the dock offers nothing and says whose decision it is. The record is keyed by the window's kind, so a new kind of window fails to compile until it has its line.
import type { Window } from "../../../rules/core/window-types.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { isAllySeat } from "../seat.ts";

/** The kinds of window the engine opens. */
export type WindowKind = Window["kind"];

/** The line for each kind of window, given the other player's name. */
export const OTHER_LINES: Readonly<Record<WindowKind, (name: string) => string>> = {
  mulligan: (name) => `Waiting for ${name} to choose an opening hand`,
  pass: (name) => `Waiting for ${name} to finish their turn`,
  travel: (name) => `Waiting for ${name} to choose whether to travel`,
  optionalEngage: (name) => `Waiting for ${name} to choose whether to engage an enemy`,
  chooseEnemy: (name) => `Waiting for ${name} to choose an enemy`,
  defense: (name) => `Waiting for ${name} to choose a defender`,
  archery: (name) => `Waiting for ${name} to assign the archery damage`,
  playerAttack: (name) => `Waiting for ${name} to choose attackers`,
  hideCommit: (name) => `Waiting for ${name} to choose characters to hide`,
  fortitudeCommit: (name) => `Waiting for ${name} to choose characters for the fortitude test`,
  escapeCommit: (name) => `Waiting for ${name} to choose characters for the escape test`,
  frameAction: (name) => `Waiting for ${name} to take an action`,
  choose: (name) => `Waiting for ${name} to make a choice`,
  cancelOffer: (name) => `Waiting for ${name} to choose whether to cancel`,
  response: (name) => `Waiting for ${name} to choose whether to respond`,
  look: (name) => `Waiting for ${name} to look at a card`,
  resolution: (name) => `Waiting for ${name} to choose how the scenario ends`,
};

/** What the table asks of the player at each kind of window, as a short line for the Online tables list (the dock's own title is the table's). Keyed like `OTHER_LINES`, so a new kind of window has one. */
export const YOUR_LINES: Readonly<Record<WindowKind, string>> = {
  mulligan: "Choose an opening hand",
  pass: "Finish your decisions",
  travel: "Choose whether to travel",
  optionalEngage: "Choose whether to engage an enemy",
  chooseEnemy: "Choose an enemy",
  defense: "Choose a defender",
  archery: "Assign the archery damage",
  playerAttack: "Choose attackers",
  hideCommit: "Choose characters to hide",
  fortitudeCommit: "Choose characters for the fortitude test",
  escapeCommit: "Choose characters for the escape test",
  frameAction: "Take an action",
  choose: "Make a choice",
  cancelOffer: "Choose whether to cancel",
  response: "Choose whether to respond",
  look: "Look at a card",
  resolution: "Choose how the scenario ends",
};

/** The line for the other player's decision at a state, or a plain waiting line when no window is open. */
export function otherLine(game: ScenarioState, names: readonly string[]): string {
  // The Bree-landers' seat is decided by the first player (alep.bree-landers-player): the line names that person.
  const asked = isAllySeat(game, game.activeSeat) ? game.firstPlayer : game.activeSeat;
  const name = names[asked] ?? `Player ${asked + 1}`;
  const kind = game.window?.kind;
  return kind ? OTHER_LINES[kind](name) : `Waiting for ${name}`;
}
