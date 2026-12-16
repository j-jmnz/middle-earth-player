// The words of the waiting room's invite section, the table code and the sat-down notice (docs/design-system.md, Online play). Plain functions of their inputs, so a test reads each one.

export const INVITE_TITLE = "Invite a player";
export const LINK_TITLE = "Link and code";
export const INVITE_HOST_FALLBACK = "A player";
export const INVITE_NOTE = "Send this message. The link opens this waiting room.";
export const SHARE_INVITE = "Share the invite";
export const COPY_LINK = "Copy link";
export const SHOW_CODE = "Show code";
export const HIDE_CODE = "Hide code";

/** The sentence that goes with the link: who asks, which game and how hard. One sentence, then the link on its own line. */
export const inviteSentence = (host: string, scenario: string, difficulty: string): string => `${host} invites you to play ${scenario} on ${difficulty} difficulty in Middle-Earth Player.`;
export const inviteMessage = (host: string, scenario: string, difficulty: string, link: string): string => `${inviteSentence(host, scenario, difficulty)}\n${link}`;

/** The title and the description of the card a pasted invite link shows. The page is static, so they do not name the table (scripts/webapp/site.ts, `withInviteCard`). */
export const INVITE_CARD_TITLE = "You are invited to a table";
export const INVITE_CARD_TEXT = "Open the link to join a game of Middle-Earth Player.";

export const CODE_TITLE = "Table code";
export const CODE_NOTE = "Say the code, or send the link. The other player types the code in Join with a code.";
export const CODE_WAITING = "The code is not ready yet.";

export const SAT_SWITCH = "Tell me when a player sits down";
export const SAT_SWITCH_NOTE = "If I leave this screen.";
export const satTitle = (name: string): string => `${name} sat down`;
export const satBody = (name: string, scenario: string): string => `${name} sat down at your ${scenario} table.`;
export const SAT_PLAYER = "A player";
/** The one muted line under the switch: Back leaves the table open, and whether the app tells the host. */
export const SAT_BACK_ON = "Back leaves the table open. The app tells you when a player sits down.";
export const SAT_BACK_OFF = "Back leaves the table open. The app does not tell you when a player sits down.";
export const GO_TO_WAITING_ROOM = "Go to the waiting room";
export const SAT_NOT_NOW = "Not now";
export const SAT_DENIED = "This browser does not show notifications. The notice shows in the app only.";

export const JOIN_TITLE = "Join with a code";
export const JOIN_PLACEHOLDER = "Code or invite link";
export const JOIN_LABEL = "Table code or invite link";
export const JOIN_BUTTON = "Join";
export const JOIN_BAD = "That is not a table code or an invite link. Type the six characters, or paste the whole link.";
export const JOIN_NO_TABLE = "No open table has that code. Check it and try again.";
export const JOIN_SIGN_IN = "Sign in to join with a code. An invite link asks you to sign in when it opens.";
export const JOIN_FAILED = "The code could not be checked. Try again.";
/** The wrong-code limit's line: how long the player waits before the next try, in whole minutes. */
export const joinLimited = (seconds: number): string => {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many wrong codes. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
};
