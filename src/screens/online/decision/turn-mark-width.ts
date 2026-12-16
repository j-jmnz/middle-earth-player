// The width the top bar keeps for the turn mark beside the menu button, in points at Medium (docs/design-system.md, Online play). A name's segment is counted from its words at label size (about 6.6 points a
// letter) with 8 points of padding each side, held between a least and a most so a long name is cut with an ellipsis and a short one still reads as a button. Pure.
const LETTER = 6.6;
const PAD = 16;
const LEAST = 40;
const MOST = 76;
// The capsule's own padding round its two segments.
const EDGE = 4;

/** One name's segment, in points. */
export const segmentWidth = (name: string): number => Math.min(MOST, Math.max(LEAST, Math.ceil(name.length * LETTER) + PAD));

// The away dot before the other player's name (6 points and a 4 point gap): the words of the state are in the quiet line and the dock, not in the capsule, since the bar has no room for them beside a long name.
export const AWAY_DOT = 10;

/** The capsule's width for the player's own word and the other player's name; `away` adds the dot that says the other player's seat has no connection. */
export const turnMarkWidth = (own: string, other: string, away = false): number => segmentWidth(own) + segmentWidth(other) + (away ? AWAY_DOT : 0) + EDGE;
