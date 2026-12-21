import type { Effect } from "../../../catalog/boundary.ts";

// The One Ring, Give Me the Ring and Sauron's treacheries of The Mirror of Galadriel (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel).
// Rules: alep.the-mirror-of-galadriel-turncoat, alep.turncoat-characters, alep.faq-505018, alep.faq-the-mirror-of-galadriel-the-one-ring, alep.the-mirror-of-galadriel-deserter (data/rules/entries.json).
const WHILE = { until: "whileSourceInPlay" } as const;
const MINE = { type: "character", control: "you" } as const;
const DESERTER = { ...MINE, deserter: true, highestAttack: true } as const;
const SAURON = { type: "enemy" as const, control: "any" as const, names: ["Sauron"], staging: true as const };

// "If the effect below is canceled, the player who revealed this card raises their threat by 10." (505058 to 505061, A:1)
const IF_CANCELED = (code: string): Effect => ({ id: `${code}:forced:1`, cardCode: code, lines: [`${code}:A:1`], timing: "forced", trigger: "revealed", subject: "self", onlyCanceled: true, instructions: [{ verb: "RaiseThreat", amount: 10, who: "actor" }] });

export const RING_RECORDS: readonly Effect[] = [
  // 505044 The One Ring. A:1 Immune to non-Master player card effects. A:2 The attached hero is the Ring-lord, and its controller the Ring-lord player (the flag `ringLord` on the host).
  { id: "505044:constant:2", cardCode: "505044", lines: ["505044:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "immuneToNonMaster", amount: 1, ...WHILE, target: "self" }] },
  { id: "505044:constant:3", cardCode: "505044", lines: ["505044:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "ringLord", amount: 1, ...WHILE, target: "host" }] },
  // A:3 Response: After The One Ring attaches to a hero, choose a numerical value in that hero's text box; it is considered to be double that value while The One Ring is attached. Every Setup that attaches the Ring to a hero runs it (TriggerRingAttached); the value is chosen among the numbers the hero's own records print.
  { id: "505044:response:1", cardCode: "505044", lines: ["505044:A:3"], timing: "response", trigger: "ringAttached", instructions: [{ verb: "DoubleHeroValue" }] },
  // B:2 Each character attacking the attached enemy cannot gain more than 5 Attack from a single card effect. B:3 Forced: After the attached enemy attacks you, retreat X, X the excess damage dealt by its attack (the attack that ends notes its excess damage as the amount of the event, core combat/shadow.ts).
  { id: "505044:constant:4", cardCode: "505044", lines: ["505044:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attackGainCap5", amount: 1, ...WHILE, target: "host" }] },
  { id: "505044:forced:1", cardCode: "505044", lines: ["505044:B:3"], timing: "forced", trigger: "attackResolved", subject: "host", instructions: [{ verb: "Retreat", amount: { x: true } }] },
  // 505043 The Dark Lord Beckons. B:2 Give Me the Ring (trigger only when instructed): The Ring-lord gains turncoat until the end of the game. Attach The One Ring to Sauron, Claimed side faceup.
  { id: "505043:forced:2", cardCode: "505043", lines: ["505043:B:2"], timing: "forced", trigger: "giveMeTheRing", instructions: [{ verb: "TurnCharacter", target: "ringLord" }, { verb: "AttachRingToSauron" }] },
  // 505057 Sauron. A:2 When Revealed: Trigger Give Me the Ring on The Dark Lord Beckons.
  { id: "505057:whenRevealed:1", cardCode: "505057", lines: ["505057:A:2"], timing: "whenRevealed", instructions: [{ verb: "TriggerGiveMeTheRing" }] },
  // 505058 Turncoat. When Revealed: the revealer chooses the deserter character they control with the highest Attack (any character they control with no deserter); it gains turncoat and makes an immediate attack.
  IF_CANCELED("505058"),
  {
    id: "505058:whenRevealed:1",
    cardCode: "505058",
    lines: ["505058:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: DESERTER, when: { kind: "canPick", pick: DESERTER } },
      { verb: "Pick", pick: { ...MINE, highestAttack: true }, when: { kind: "not", condition: { kind: "canPick", pick: DESERTER } } },
      { verb: "TurnCharacter", target: "picked" },
      { verb: "ImmediateAttackBy", target: "picked" },
    ],
  },
  // 505059 When Revealed: Sauron makes an immediate attack against the revealer. Deserter characters cannot be declared as defenders for this attack.
  IF_CANCELED("505059"),
  {
    id: "505059:whenRevealed:1",
    cardCode: "505059",
    lines: ["505059:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ModifyStat", stat: "cannotDefend", amount: 1, until: "endOfAttack", holders: { ...MINE, deserter: true } },
      { verb: "Pick", pick: SAURON },
      { verb: "ImmediateAttackBy", target: "picked" },
    ],
  },
  // 505060 When Revealed: the revealer deals 1 damage to each character they control, then retreats 1 for each deserter character damaged in this way.
  IF_CANCELED("505060"),
  {
    id: "505060:whenRevealed:1",
    cardCode: "505060",
    lines: ["505060:A:2"],
    timing: "whenRevealed",
    instructions: [{ verb: "Each", pick: MINE, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }, { verb: "Retreat", amount: 1, when: { kind: "matches", card: "picked", pick: { ...MINE, deserter: true } } }] }],
  },
  // 505061 A:1 only: its A:2 (the most common printed Trait, half of the characters sharing it, deserters first) stays open.
  IF_CANCELED("505061"),
];
