import type { Effect } from "../../../catalog/boundary.ts";

// Records of The Shire's Reckoning (ALeP, 307001 to 307023) whose mechanics only this pack prints (src/catalog/families/shire.ts). The other lines of the pack are in src/effects/authored/pool/TSR.ts.
const MINSTREL = { type: "character", control: "any", trait: "Minstrel" } as const;

export const RECORDS: readonly Effect[] = [
  // Goldberry. "Response: After you play a Song event, attach it to a Minstrel character. It counts as a Song attachment with a blank text box. (Limit once per round.)"
  {
    id: "307003:response:1",
    cardCode: "307003",
    lines: ["307003:A:2"],
    timing: "response",
    trigger: "eventResolved",
    eventSeat: "you",
    subject: { type: "card", control: "you", cardType: "event", trait: "Song" },
    limit: "oncePerRound",
    condition: { kind: "canPick", pick: MINSTREL },
    instructions: [{ verb: "Pick", pick: MINSTREL }, { verb: "AttachSubjectEvent" }],
  },
];

export const REPLACES: readonly string[] = [];
