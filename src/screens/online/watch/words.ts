// The words of the spectators (docs/plans/online-multiplayer.md, 13): the mark, the count, the sheet and the lines a spectator reads. Plain strings and functions, so a test reads each one.

export const WATCHING_MARK = "Watching";
export const spectatorCount = (count: number): string => `${count} ${count === 1 ? "spectator" : "spectators"}`;
export const WATCH_NOTE = "You watch this table. You cannot make a move.";
export const STOP_WATCHING = "Stop watching";
export const viewArea = (name: string): string => `View ${name}'s area`;
export const WATCH_LOBBY_LINE = "You watch this table. It starts when both players are ready.";
export const spectatorsRow = (count: number, on: boolean): string => `Spectators \u00B7 ${count > 0 ? count : on ? "On" : "Off"}`;
export const SPECTATORS_SHEET_TITLE = "Spectators";
export const SPECTATORS_SHEET_BODY = "These players watch the table. A spectator sees a hand only when Open hands is on.";
export const NO_SPECTATORS_YET = "No one watches this table.";
export const REMOVE_SPECTATOR = "Remove";
export const removeSpectatorArmed = (name: string): string => `Tap again to remove ${name}`;
export const removeSpectatorNote = (name: string): string => `${name} cannot watch this table again.`;
export const removeSpectatorHint = (name: string): string => `Remove ${name} from the spectators. Tap twice. ${name} cannot watch this table again.`;
export const spectatorsHelp = (on: boolean): string => (on ? "On: signed-in players can watch. Turning it off needs the other player to agree." : "Off: no one can watch. Turning it on needs the other player to agree.");
export const SPECTATORS_CLOSE = "Close";
export const spectatorsAsked = (name: string, on: boolean): string => `${name} asks to turn ${on ? "on" : "off"} Spectators.`;
export const spectatorsAskedNote = (on: boolean): string => (on ? "Signed-in players could watch this table." : "Everyone who watches would be removed.");
export const spectatorsWaiting = (name: string, on: boolean): string => `Waiting for ${name} to agree to turn ${on ? "on" : "off"} Spectators.`;
export const spectatorsKeep = (on: boolean): string => (on ? "Keep Spectators off" : "Keep Spectators on");
export const WATCH_OVER = "The game is over.";
