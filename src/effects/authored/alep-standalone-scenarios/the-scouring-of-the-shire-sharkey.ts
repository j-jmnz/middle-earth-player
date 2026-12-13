import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The Sharkey treacheries of The Scouring of the Shire (500010 to 500014), the second encounter deck. Readings are in docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md (Readings).
const SARUMAN_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Saruman"] };
const EXHAUSTED_CHARACTER: PickSpec = { type: "character", control: "any", state: "exhausted" };
const MY_ALLY: PickSpec = { type: "ally", control: "you" };
const PLAYERS_3_OR_4: Condition = { kind: "count", pick: { type: "player", control: "any" }, min: 3 };
const FEWER_THAN_3: Condition = { kind: "not", condition: PLAYERS_3_OR_4 };
const NO_ALLY: Condition = { kind: "not", condition: { kind: "canPick", pick: MY_ALLY } };
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const LOCATIONS: PickSpec = { type: "location", control: "any", staging: true };

export const SHARKEY_RECORDS: readonly Effect[] = [
  // 500010 Hidden Blade. Saruman attacks each player in turn order (rr.attacks-outside-the-combat-phase); allies cannot defend against him (this round, the attacks run now).
  {
    id: "500010:whenRevealed:1",
    cardCode: "500010",
    lines: ["500010:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: SARUMAN_ENEMY },
      { verb: "ModifyStat", stat: "alliesCannotDefend", amount: 1, until: "endOfRound", target: "picked" },
      EACH_PLAYER([{ verb: "AttackFromStaging", orEngaged: true }]),
    ],
  },
  // 500011 One Ill Turn.
  {
    id: "500011:whenRevealed:1",
    cardCode: "500011",
    lines: ["500011:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "DamageEach", amount: 1, pick: EXHAUSTED_CHARACTER }, { verb: "ModifyStat", stat: "cannotBeHealed", amount: 1, until: "endOfRound", target: "characters" }],
  },
  // 500012 Voice of Saruman. Each player in turn: a random ally of theirs deals its Attack in damage to one of their heroes and is discarded; with no ally they discard all attachments of their hero with the most.
  {
    id: "500012:whenRevealed:1",
    cardCode: "500012",
    lines: ["500012:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([
        // The "no ally" branch is first, so it tests the player's allies before the picked one is discarded.
        { verb: "DiscardMostAttachments", when: NO_ALLY },
        { verb: "PickRandom", pick: MY_ALLY, when: { kind: "canPick", pick: MY_ALLY } },
        { verb: "AssignDamage", amount: { stat: "attack", of: "picked" }, pick: { type: "hero", control: "you" }, single: true, when: { kind: "canPick", pick: MY_ALLY } },
        { verb: "DiscardPicked", when: { kind: "canPick", pick: MY_ALLY } },
      ]),
    ],
  },
  // 500013 Curse Upon the Shire. Each player chooses: threat +1 for each ally they control, or discard 2 allies they control (not offered with fewer than 2).
  {
    id: "500013:whenRevealed:1",
    cardCode: "500013",
    lines: ["500013:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([
        {
          verb: "Choose",
          who: "actor",
          options: [
            { id: "threat", instructions: [{ verb: "RaiseThreat", amount: { count: MY_ALLY }, who: "actor" }] },
            { id: "allies", requires: { kind: "count", pick: MY_ALLY, min: 2 }, instructions: [{ verb: "Pick", pick: MY_ALLY }, { verb: "DiscardPicked" }, { verb: "Pick", pick: MY_ALLY }, { verb: "DiscardPicked" }] },
          ],
        },
      ]),
    ],
  },
  // 500014 To the Road Again, Worm! A location is discarded from the encounter deck and added to the staging area; then X damage is dealt among characters in play, X twice the locations in play (3 times with 3 or more players), counted after the location is added.
  {
    id: "500014:whenRevealed:1",
    cardCode: "500014",
    lines: ["500014:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "DiscardUntil", type: "location" },
      { verb: "MoveEncounterCard", card: "picked", to: "staging" },
      { verb: "AssignDamage", amount: { count: LOCATIONS, times: 2 }, pick: { type: "character", control: "any" }, when: FEWER_THAN_3 },
      { verb: "AssignDamage", amount: { count: LOCATIONS, times: 3 }, pick: { type: "character", control: "any" }, when: PLAYERS_3_OR_4 },
    ],
  },
];
