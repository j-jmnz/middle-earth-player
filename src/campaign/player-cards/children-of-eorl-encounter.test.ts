// Rules: rr.shadow-effects, rr.attachment-cards, rr.constant-ability (data/rules/entries.json).
// Card specs for the Children of Eorl encounter lines that the templates read and a record already owns, from the printed lines (data/printed/oaths-of-the-rohirrim.json, read against the publisher's pictures):
// 300039:A:2, 300052:A:3, 300072:A:3, 300073:A:3. The other lines of the three scenarios have no record yet (the engine half is the next step). The stand-in heroes are the harness's (test/harness/card-spec.ts).
import { cardSpecs, attack, defend, stat, zone, type Row } from "../../../test/harness/card-spec.ts";

// 300039 Recreant Rider: "Shadow: Return attacking enemy to the staging area after this attack."
const BEACON: readonly Row[] = [
  { line: "300039:A:2", name: "its Shadow returns the attacking enemy to the staging area after the attack", act: [attack("f0", { shadow: "300039" }), defend("dh1")], expect: [zone("f0", "staging"), zone("300039", "encounterDiscard")] },
];

// 300052 Sneaky Thief: "Shadow: If this attack destroys a character, attacking enemy makes an additional attack." The attack destroys the defending ally, then the enemy attacks again, undefended, and its 6 Attack destroys the hero it lands on (the harness's second stand-in hero, dh2).
const ERELAS: readonly Row[] = [
  { line: "300052:A:3", name: "the attack destroys the defending ally, so the enemy makes an additional attack", layout: { play: ["ally"] }, act: [attack("300047", { shadow: "300052" }), defend("ally")], expect: [zone("ally", "discard"), zone("dh2", "discard")] },
];

// 300072 Flinthoof: "Attached hero gets +1 Attack." 300073 Brightmane: "Attached hero gets +1 Willpower."
const IRE: readonly Row[] = [
  { line: "300072:A:3", name: "the attached hero gets +1 Attack and the other hero does not", layout: { attached: [{ code: "300072", to: "dh1" }] }, act: [], expect: [stat("dh1", "attack", 3), stat("dh2", "attack", 2)] },
  { line: "300073:A:3", name: "the attached hero gets +1 Willpower and the other hero does not", layout: { attached: [{ code: "300073", to: "dh1" }] }, act: [], expect: [stat("dh1", "willpower", 3), stat("dh2", "willpower", 2)] },
];

cardSpecs("the-battle-for-the-beacon", BEACON);
cardSpecs("ambush-at-erelas", ERELAS);
cardSpecs("the-horse-lords-ire", IRE);
