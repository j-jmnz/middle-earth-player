// Rules: docs/agents/effect-authoring.md (Readings the review catches). A LoseGame with no `reason` and no `saysHow` words the loss "<the event's subject> left play" (`LoseGame` in src/rules/families/misc/index.ts), so a record
// on a trigger whose subject is another card than the one the rule is about names the wrong card (Submit or Die, 21034, found by the soak: the destroyed character was named). A record whose trigger has a subject that is not
// `"self"` holds a `reason` or `saysHow`, or is listed below with why the subject is the card the rule is about. A new finding fails the test and a listed record that has a reason now is stale.
import { describe, expect, it } from "vitest";

import type { Effect, Instruction } from "../../src/catalog/boundary.ts";
import { EFFECTS } from "../../src/effects/index.ts";

const SUBJECT_IS_THE_CARD: Readonly<Record<string, string>> = {
  "01129:triggered:1": "The subject is Mendor: \"If Mendor leaves play\" (the log names him, the card the rule is about).",
  "01130:triggered:1": "The subject is Mendor: \"If Mendor leaves play\" (the log names him, the card the rule is about).",
  "21034:forced:1": "Submit or Die: the subject is the destroyed character, not Submit or Die, so the loss names the wrong card. The audit branch (fix/audit-vengeance-of-mordor) adds the `reason`; remove this entry with it.",
};

function loseGames(instructions: readonly Instruction[]): Instruction[] {
  return instructions.flatMap((instruction) => {
    const inner = instruction as unknown as { then?: Instruction[]; else?: Instruction[]; instructions?: Instruction[]; options?: { instructions?: Instruction[] }[] };
    const nested = [...(inner.then ?? []), ...(inner.else ?? []), ...(inner.instructions ?? []), ...(inner.options ?? []).flatMap((option) => option.instructions ?? [])];
    return [...(instruction.verb === "LoseGame" ? [instruction] : []), ...loseGames(nested)];
  });
}

function findings(): string[] {
  return (EFFECTS as readonly Effect[])
    .filter((effect) => effect.trigger != null && effect.subject != null && effect.subject !== "self")
    .filter((effect) => loseGames(effect.instructions).some((lose) => lose.verb === "LoseGame" && lose.reason == null && lose.saysHow !== true))
    .map((effect) => effect.id)
    .sort();
}

describe("the LoseGame records on a trigger with another card as subject", () => {
  it("say which card the loss is about, or are listed", () => {
    const found = findings();
    expect(found.filter((id) => SUBJECT_IS_THE_CARD[id] == null), "add a `reason` to the LoseGame").toEqual([]);
    expect(Object.keys(SUBJECT_IS_THE_CARD).filter((id) => !found.includes(id)), "stale entries").toEqual([]);
  });
});
