// Rules: docs/agents/effect-authoring.md (Readings the review catches). A LoseGame with no `reason` and no `saysHow` words the loss "<the event's subject> left play" (`LoseGame` in src/rules/families/misc/index.ts), so a record
// on a trigger whose subject is another card than the one the rule is about names the wrong card. A record whose trigger has a subject that is not `"self"` holds a `reason` or `saysHow`, or is listed below.
// A new finding fails the test; a listed record that is no finding is stale.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { EFFECTS } from "../../src/effects/index.ts";
import { walk } from "../../test/harness/record-walk.ts";

const SUBJECT_IS_THE_CARD: Readonly<Record<string, string>> = {
  "01129:triggered:1": "The subject is Mendor: \"If Mendor leaves play\" (the log names him, the card the rule is about).",
  "01130:triggered:1": "The subject is Mendor: \"If Mendor leaves play\" (the log names him, the card the rule is about).",
  "308020:triggered:1": "The subject is Wolfsbane Jack: \"If Wolfsbane Jack leaves play\" (the log names him, the card the rule is about).",
};

const KNOWN_WRONG: Readonly<Record<string, string>> = {
};

function namesNoReason(effect: Effect): boolean {
  let found = false;
  walk(effect.instructions, (instruction) => {
    if (instruction.verb === "LoseGame" && instruction.reason == null && instruction.saysHow !== true) found = true;
  });
  return found;
}

function findings(): string[] {
  return (EFFECTS as readonly Effect[])
    .filter((effect) => effect.trigger != null && effect.subject != null && effect.subject !== "self")
    .filter(namesNoReason)
    .map((effect) => effect.id)
    .sort();
}

describe("the LoseGame records on a trigger with another card as subject", () => {
  it("say which card the loss is about, or are listed", () => {
    const found = findings();
    const listed = { ...SUBJECT_IS_THE_CARD, ...KNOWN_WRONG };
    expect(found.filter((id) => listed[id] == null), "add a `reason` to the LoseGame").toEqual([]);
    expect(Object.keys(listed).filter((id) => !found.includes(id)), "stale entries").toEqual([]);
  });
});
