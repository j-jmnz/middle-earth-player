// Rules: rr.constant-ability, rr.cannot, rr.shadow-effects (data/rules/entries.json).
// Card specs for the template-generated records of Mustering of the Rohirrim (Oaths of the Rohirrim part 5; ledger data/printed/oaths-of-the-rohirrim.json): Raven Clan Warchief 305155:A:1 and
// Raven Clan Sharpshooter 305174:A:3. The scenario is not playable yet: its Tests task adds its other rows to this file or to spec.test.ts (the scaffold `pnpm scenario new` does not write this file).
// The stand-in heroes dh1 and dh2 have 2 Willpower, 2 Attack, 2 Defense and 6 hit points. `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes.
import { attack, cardSpecs, damageOn, defend, flag, type Row } from "../../../../test/harness/card-spec.ts";

const ROWS: readonly Row[] = [
  // 305155 Raven Clan Warchief: "Cannot have attachments."
  { line: "305155:A:1", name: "no attachments can be played on it", layout: { staging: ["305155"] }, act: [], expect: flag("305155", "cannotHaveAttachments") },
  // 305174 Raven Clan Sharpshooter: "Shadow: Attacking enemy gets +2 Attack." The filler enemy attacks for 1 against the defender's 2 Defense: 1 damage with the +2.
  { line: "305174:A:3", name: "its Shadow gives the attacking enemy +2 Attack", act: [attack("f0", { shadow: "305174" }), defend("dh1")], expect: damageOn("dh1", 1) },
];

cardSpecs("mustering-of-the-rohirrim", ROWS);
