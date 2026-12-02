import type { Ask } from "../asks.ts";

// The choice words of The Thing in the Depths, one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-thing-in-the-depths --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-thing-in-the-depths` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 905001:forced:3 (The Thing in the Depths Nightmare, forced): Forced: At the end of the refresh phase, resolve the grapple keyword on each Tentacle enemy in play."
  "905001:forced:3 @0 ResolveGrappleEach": { note: "The Thing in the Depths Nightmare: choose the next Tentacle enemy to resolve its Grapple keyword, one after the other.", verb: "Grapple" },
  // 905006:shadow:1 (Slithering Arm, shadow): Shadow: Either resolve Slithering Arm's grapple keyword, or treat this attack as undefended.
  "905006:shadow:1 @0 Choose": { owned: true, note: "Slithering Arm's Shadow: you either resolve its Grapple keyword, or treat this attack as undefended." },
  "905006:shadow:1 @0 grapple": { label: "Resolve Slithering Arm's Grapple keyword. With no location in the staging area it is added to the staging area" },
  "905006:shadow:1 @0 undefended": { label: "Treat this attack as undefended" },
};
