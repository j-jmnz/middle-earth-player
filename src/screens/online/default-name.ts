// The display name the app suggests to a player who signed in with Discord (docs/architecture.md, Accounts, Profile): their Discord name (the global display name, else the user name; the sign-in's label)
// fitted to the server's name rules (accounts/name-rules.ts, `readName`; a test holds the two together). Nothing is saved from it: the player sees it in the name step and taps Save name.
import { isSignedIn, type SessionState } from "../account/session";

const MIN = 3;
const MAX = 20;
const REFUSED = /[^\p{L}\p{Nd} '-]/gu;
const EDGES = /^[^\p{L}\p{Nd}]+|[^\p{L}\p{Nd}]+$/gu;

const HAS_LETTER = /[\p{L}\p{Nd}]/u;

/** A Discord name made into one the rules accept, or null when too little is left (under 3 characters). Characters the rules refuse are removed, a word with no letter or digit is dropped, a name of more than two words keeps the first two, and it is cut to 20 characters. */
export function fitName(label: string): string | null {
  const normalised = label.slice(0, 200).normalize("NFKC").replace(/’/g, "'");
  // Removing a character can leave marks that compose with their neighbours, so the text is normalised again.
  const allowed = normalised.replace(REFUSED, "").normalize("NFKC");
  const words = allowed.split(" ").filter((word) => HAS_LETTER.test(word)).slice(0, 2).join(" ");
  const cut = [...words].slice(0, MAX).join("").replace(EDGES, "");
  return [...cut].length >= MIN ? cut : null;
}

/** The name the step opens with: the fitted Discord name of a player signed in with Discord, else nothing. */
export function suggestedName(session: SessionState): string | null {
  return isSignedIn(session) && session.provider === "discord" && session.label ? fitName(session.label) : null;
}
