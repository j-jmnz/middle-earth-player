// Rules: rr.attachment-cards, rr.restricted, rr.action, alep.faq-309038 (data/rules/entries.json).
// Saruman of Fangs in the Dark (309038; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json). The table kit is test/player-cards/fitd-kit.ts.
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { endRound, hosts as hostsFor, stat } from "../../../test/harness/player-table.ts";
import { begin, idsOf } from "../../../test/harness/scene.ts";
import { ARTIFACT, SARUMAN, table, trigger, WARRIOR } from "../../../test/player-cards/fitd-kit.ts";
import { EFFECTS } from "../../effects/index.ts";
import { spheresOf } from "../../rules/families/costs/pay.ts";
import { heldAmount } from "../../rules/core/state.ts";
import { printedOf } from "../../rules/core/printed.ts";

const SPHERES = ["leadership", "lore", "spirit", "tactics"] as const;

describe("Saruman (309038:A:1)", () => {
  // "While Saruman has an Artifact card attached, he is considered to have the printed Leadership, Lore, Spirit, and Tactics icons.": none alone, all four with an Artifact attached.
  lineSpec("309038:A:1", "Saruman: has the four icons while an Artifact is attached", (effects) => {
    const alone = table(effects, { heroes: [{ code: SARUMAN, seat: 0 }] });
    const bare = spheresOf(alone.state, idsOf(alone, SARUMAN), "neutral", alone.ctx);
    for (const sphere of SPHERES) expect(bare).not.toContain(sphere);
    const armed = table(effects, { heroes: [{ code: SARUMAN, seat: 0 }], attached: [{ code: ARTIFACT, host: SARUMAN }] });
    const icons = spheresOf(armed.state, idsOf(armed, SARUMAN), "neutral", armed.ctx);
    for (const sphere of SPHERES) expect(icons).toContain(sphere);
  });

  // "Artifact cards cannot be attached or unattached from him except by the effect below.": an Artifact in hand has no host to play on in Saruman, and an encounter card effect cannot discard one attached.
  lineSpec("309038:A:1", "Saruman: an Artifact cannot be played onto him and the one attached cannot be discarded by a card effect", (effects) => {
    const tab = table(effects, { heroes: [{ code: SARUMAN, seat: 0 }], hand: [{ code: ARTIFACT, seat: 0 }] });
    expect(hostsFor(tab, idsOf(tab, ARTIFACT))).not.toContain(idsOf(tab, SARUMAN));
    const armed = table(effects, { heroes: [{ code: SARUMAN, seat: 0 }], attached: [{ code: ARTIFACT, host: SARUMAN }] });
    const artifact = idsOf(armed, ARTIFACT);
    expect(heldAmount(armed.state, artifact, "cannotBeDiscardedByEncounter")).toBe(1);
  });
});

describe("Saruman (309038:A:2)", () => {
  // "Action: Attach an Artifact card from your hand to Saruman. Ignore eligibility and the guarded (X) keyword. At the end of the round, discard it.": it attaches from the hand to Saruman, and goes to the discard pile at the end of the round.
  lineSpec("309038:A:2", "Saruman: attaches an Artifact from the hand to himself, discards it at the end of the round", (effects) => {
    const tab = table(effects, { heroes: [{ code: SARUMAN, seat: 0 }, { code: WARRIOR, seat: 0 }], hand: [{ code: ARTIFACT, seat: 0 }] });
    const saruman = idsOf(tab, SARUMAN);
    const artifact = idsOf(tab, ARTIFACT);
    const run = trigger(begin(tab.state), tab, saruman, "309038:action:1");
    expect(run.state.cards[artifact]?.host).toBe(saruman);
    expect(run.state.cards[artifact]?.zone).toBe("play");
    const over = endRound(run.state, tab).state;
    expect(over.cards[artifact]?.zone).toBe("discard");
  });

  it("309038:action:1 can be used again in the round for each Artifact in the hand, and refuses with none", () => {
    const tab = table(EFFECTS, { heroes: [{ code: SARUMAN, seat: 0 }], hand: [{ code: ARTIFACT, seat: 0 }, { code: ARTIFACT, seat: 0 }] });
    const saruman = idsOf(tab, SARUMAN);
    let run = trigger(begin(tab.state), tab, saruman, "309038:action:1");
    run = trigger(run, tab, saruman, "309038:action:1");
    expect(run.state.cards[saruman]?.attachments.length).toBe(2);
    expect(() => trigger(run, tab, saruman, "309038:action:1")).toThrow();
    expect(printedOf(tab.ctx.cards, ARTIFACT).traits).toContain("Artifact");
    expect(stat(run.state, tab, saruman, "attack")).toBeGreaterThanOrEqual(0);
  });
});
