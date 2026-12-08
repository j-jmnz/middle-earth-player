// Rules: rr.reveal, rr.in-play-and-out-of-play (data/rules/entries.json).
// Card specs for the template-generated records of The Aldburg Plot (Oaths of the Rohirrim part 1; ledger data/printed/oaths-of-the-rohirrim.json): the When Revealed of the two locations' back sides,
// 301022:B:1 and 301023:B:1. The scenario is not playable yet: its Tests task adds its other rows to this file or to spec.test.ts (the scaffold `pnpm scenario new` does not write this file).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes.
import { cardSpecs, resolve, zone, type Row } from "../../../../test/harness/card-spec.ts";

const ROWS: readonly Row[] = [
  // 301022 Garrison Barracks, back: "When Revealed: Add The Man with the Twisted Lip to the staging area."
  { line: "301022:B:1", name: "when revealed it adds the set-aside Man with the Twisted Lip to the staging area", layout: { setAside: ["301014"] }, act: resolve("301022", "whenRevealed"), expect: zone("301014", "staging") },
  // 301023 The Horse's Tail, back: "When Revealed: Add Whisperer in the Darkness to the staging area."
  { line: "301023:B:1", name: "when revealed it adds the set-aside Whisperer in the Darkness to the staging area", layout: { setAside: ["301017"] }, act: resolve("301023", "whenRevealed"), expect: zone("301017", "staging") },
];

cardSpecs("the-aldburg-plot", ROWS);
