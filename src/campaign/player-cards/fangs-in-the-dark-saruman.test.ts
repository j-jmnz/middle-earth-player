// Rules: rr.attachment-cards, rr.restricted, rr.action, alep.faq-309038 (data/rules/entries.json).
// Saruman of Fangs in the Dark (309038; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json). The table kit is test/player-cards/fitd-kit.ts.
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { choices, endRound, hosts as hostsFor, play, stat } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send } from "../../../test/harness/scene.ts";
import { ARTIFACT, RESTRICTED_ARTIFACT, RESTRICTED_GEAR, SARUMAN, table, trigger, WARRIOR } from "../../../test/player-cards/fitd-kit.ts";
import type { Effect } from "../../catalog/boundary.ts";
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

describe("Saruman's bound Artifacts (309038:A:1, alep.faq-309038)", () => {
  // Test-only Actions on the Warrior: a card effect that returns the Artifact to the hand, one that discards it, one that moves it to another hero, and a Response-free way to attach more restricted Artifacts.
  const PICK = { type: "attachment", control: "any", trait: "Artifact", discarded: true } as const;
  const PROBES: readonly Effect[] = [
    { id: "probe:return", cardCode: WARRIOR, lines: ["probe:A:1"], timing: "action", instructions: [{ verb: "Pick", pick: { ...PICK, discarded: undefined } }, { verb: "ReturnToHand" }] },
    { id: "probe:discard", cardCode: WARRIOR, lines: ["probe:A:2"], timing: "action", instructions: [{ verb: "Pick", pick: PICK }, { verb: "DiscardPicked" }] },
    { id: "probe:move", cardCode: WARRIOR, lines: ["probe:A:3"], timing: "action", instructions: [{ verb: "Pick", pick: { ...PICK, discarded: undefined } }, { verb: "Reattach", card: "picked" }] },
  ];
  const armed = (code = ARTIFACT) => table([...EFFECTS, ...PROBES], { heroes: [{ code: SARUMAN, seat: 0 }, { code: WARRIOR, seat: 0 }], attached: [{ code, host: SARUMAN }] });
  const used = (tab: ReturnType<typeof armed>, effect: string) => send(begin(tab.state), { type: "Trigger", cardId: idsOf(tab, WARRIOR), effectId: effect }, tab.ctx);

  // "cannot be ... unattached from him": a card effect that returns it to the hand, discards it or moves it to another hero leaves it on Saruman.
  it("309038:A:1 Saruman: a card effect cannot return, discard or move the Artifact attached to him", () => {
    for (const effect of ["probe:return", "probe:discard", "probe:move"]) {
      const tab = armed();
      let run;
      try {
        run = used(tab, effect);
      } catch {
        // No target is offered, so the Action cannot be used: the card stays.
        expect(tab.state.cards[idsOf(tab, ARTIFACT)]?.host).toBe(idsOf(tab, SARUMAN));
        continue;
      }
      expect(run.state.cards[idsOf(tab, ARTIFACT)]).toMatchObject({ host: idsOf(tab, SARUMAN), zone: "play" });
    }
  });

  // alep.faq-309038: "placing an attachment in the discard pile due to the restricted keyword counts as unattaching it": 3 restricted Artifacts stay on Saruman.
  it("309038:A:1 Saruman: more than two restricted Artifacts stay attached", () => {
    const tab = table(EFFECTS, { heroes: [{ code: SARUMAN, seat: 0 }], hand: [RESTRICTED_ARTIFACT, RESTRICTED_ARTIFACT, RESTRICTED_ARTIFACT, RESTRICTED_GEAR].map((code) => ({ code, seat: 0 })) });
    let run = begin(tab.state);
    for (let at = 0; at < 3; at += 1) {
      run = trigger(run, tab, idsOf(tab, SARUMAN), "309038:action:1");
      while (run.state.window?.kind === "choose") run = send(run, { type: "Choose", optionId: choices(run.state, tab)[0] ?? "" }, tab.ctx);
    }
    // A restricted Item played onto him asks for no discard: the Restricted keyword counts and discards no Artifact on him.
    run = play(run, tab, idsOf(tab, RESTRICTED_GEAR), idsOf(tab, SARUMAN));
    expect(run.state.window?.kind).not.toBe("choose");
    expect((tab.ids[RESTRICTED_ARTIFACT] ?? []).map((id) => run.state.cards[id]?.host)).toEqual([idsOf(tab, SARUMAN), idsOf(tab, SARUMAN), idsOf(tab, SARUMAN)]);
    expect(run.state.cards[idsOf(tab, RESTRICTED_GEAR)]?.host).toBe(idsOf(tab, SARUMAN));
  });
});
