// Rules: rr.forced, rr.first-player, rr.ownership-and-control, rr.the-letter-x, rr.player-elimination, alep.turncoat-characters, alep.faq-307014, alep.last-gasp (data/rules/entries.json). One test a line of the Scheme quests, Susie, Orc-eyes, Tribute and Jack.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, codesIn, engagedCodes, idOf, legalIntents, opened, opening, resolveRecords, send, zoneOf, type Run } from "../../../../test/harness/scene-kit.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { destroyAndAnnounce } from "../../../rules/core/destroy.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { announce, bree, card, has, threatOf, TOWN } from "./kit.ts";

const town = (progress = 8) => ({ code: TOWN, progress });

describe("308012 A Web of Lies", () => {
  lineSpec("308012:A:1", "Susie comes, and each player's costliest ally turns, keeping its state", (effects) => {
    const made = bree(effects, { staging: ["308012"], setAside: ["308018"], play: ["01073", "01013"] }, ["01073", "01013"]);
    const state = updateCard(made.state, idOf(made.state, "01073"), { exhausted: true });
    const after = resolveRecords(state, made.ctx, "308012", "whenRevealed", idOf(state, "308012")).state;
    expect(zoneOf(after, "308018")).toBe("staging");
    expect(engagedCodes(after)).toEqual(["01073~turned"]);
    expect(card(after, "01073~turned").exhausted).toBe(true);
    expect(zoneOf(after, "01013")).toBe("play");
  });

  lineSpec("308012:A:1", "the first player picks among another player's tied allies", (effects) => {
    const made = bree(effects, { seats: 2, staging: ["308012"], setAside: ["308018"], play: ["01073", { code: "01013", seat: 1 }, { code: "01028", seat: 1 }] }, ["01013", "01028", "01073"]);
    const seats: number[] = [];
    const after = resolveRecords(made.state, made.ctx, "308012", "whenRevealed", idOf(made.state, "308012"), (state) => {
      seats.push(state.window?.kind === "choose" ? state.window.seat : -1);
      return idOf(state, "01028");
    }).state;
    expect(seats).toEqual([0]);
    expect([engagedCodes(after, 0), engagedCodes(after, 1)]).toEqual([["01073~turned"], ["01028~turned"]]);
  });

  lineSpec("308012:A:2", "half of Susie's remaining hit points leaves the Town at the round's end", (effects) => {
    const made = bree(effects, { staging: ["308012", { code: "308018", damage: 3 }, town(8)] });
    const after = announce(made, made.state, "endOfRound").state;
    expect(card(after, TOWN).progress).toBe(5);
  });

  lineSpec("308012:A:3", "Susie destroyed defeats the quest", (effects) => {
    const made = bree(effects, { staging: ["308012", "308018"] });
    const susie = card(made.state, "308018");
    const after = settle(destroyAndAnnounce(made.state, susie, printedOf(made.cards, susie.code), made.cards, []), made.ctx, []);
    expect(zoneOf(after, "308012")).toBe("victory");
  });
});

// The real combat start of 2B: the first player takes Orc-eyes' attack and `ally`, with damage to be destroyed by it, defends.
function orcAttacks(made: ReturnType<typeof bree>, state: typeof made.state, ally: string) {
  let run: Run = { state: { ...opened(made, state).state, ...opening("Encounter") }, steps: [] };
  run = send(run, { type: "DeclineEngage" }, made.ctx);
  for (let guard = 0; guard < 8 && run.state.window?.kind !== "defense"; guard += 1) {
    if (run.state.window?.kind === "choose") run = send(run, { type: "Choose", optionId: "attack" }, made.ctx);
    else {
      const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass");
      if (!pass) break;
      run = send(run, pass, made.ctx);
    }
  }
  run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, ally) }, made.ctx);
  for (let guard = 0; guard < 8 && run.state.pendingAttack; guard += 1) {
    const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass");
    if (!pass) break;
    run = send(run, pass, made.ctx);
  }
  return { made, run };
}

describe("308018 Susie and 308019 Orc-eyes", () => {
  lineSpec("308018:A:1", "no attachments, and no damage only while a turned ally is in play", (effects) => {
    const made = bree(effects, { staging: ["308018"] });
    expect([has(made.state, "308018", "cannotHaveAttachments"), has(made.state, "308018", "cannotTakeDamage")]).toEqual([true, false]);
    const turned = bree(effects, { staging: ["308018", "308012"], play: ["01013"] }, ["01013"]);
    const after = resolveRecords(turned.state, turned.ctx, "308012", "whenRevealed", idOf(turned.state, "308012")).state;
    expect(has(after, "308018", "cannotTakeDamage")).toBe(true);
  });

  lineSpec("308019:A:1", "Orc-eyes stays in the staging area", (effects) => {
    const made = bree(effects, { staging: ["308019"] });
    expect([has(made.state, "308019", "cannotLeaveStaging"), has(made.state, "308019", "cannotBeEngaged"), has(made.state, "308019", "cannotTakeDamage")]).toEqual([true, true, true]);
  });

  lineSpec("308019:A:2", "an ally its attack would destroy turns instead, and stays exhausted", (effects) => {
    const made = bree(effects, { stage: "308035", staging: ["308019"], play: ["01013"] }, ["01013"]);
    const { run } = orcAttacks(made, made.state, "01013");
    expect(engagedCodes(run.state)).toEqual(["01013~turned"]);
    expect([card(run.state, "01013~turned").damage, card(run.state, "01013~turned").exhausted]).toEqual([0, true]);
  });
});

describe("308036 Orc-eyes considered engaged", () => {
  lineSpec("308036:B:1", "Orc-eyes attacks each player in the combat phase from the staging area", (effects) => {
    const made = bree(effects, { stage: "308036", staging: ["308019"] });
    let run: Run = { state: { ...made.state, ...opening("Encounter") }, steps: [] };
    run = send(run, { type: "DeclineEngage" }, made.ctx);
    for (let guard = 0; guard < 6 && run.state.window?.kind !== "defense"; guard += 1) {
      const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass");
      if (!pass) break;
      run = send(run, pass, made.ctx);
    }
    expect(run.state.window?.kind).toBe("defense");
  });
});

describe("308020 Tribute to Gaur and Wolfsbane Jack", () => {
  lineSpec("308020:A:1", "Control the Town is not flipped, with 10 progress or at 0", (effects) => {
    const made = bree(effects, { stage: "308036", staging: ["308020", town(10)] });
    const after = announce(made, made.state, "endOfRound").state;
    expect([card(after, TOWN).face, card(after, TOWN).progress]).toEqual(["up", 10]);
    expect(legalIntents({ ...after, ...opening("Quest") }, made.ctx).some((intent) => intent.type === "Trigger")).toBe(false);
    expect(has(made.state, "308020", "cannotTakeDamage")).toBe(false);
    expect(made.state.modifiers.some((modifier) => modifier.stat === "breeTownLocked")).toBe(true);
  });

  lineSpec("308020:A:2", "each Wolf-cult enemy in play triggers, and one that arrives meanwhile does not", (effects) => {
    // The Priestess's Last Gasp reveals the Stalker, which was not in play when the quest was chosen.
    const made = bree(effects, { stage: "308036", staging: ["308020", "307043", "308025"], deck: ["307041", "f0"], heroResources: 1 });
    const asked = answering("307043");
    const after = announce(made, made.state, "becameCurrentQuest", "308020", asked.pick).state;
    expect(zoneOf(after, "307041")).toBe("staging");
    expect(after.cards[idOf(after, "dh1")]!.damage + after.cards[idOf(after, "dh2")]!.damage).toBe(0);
    expect([card(after, "dh1").resources + card(after, "dh2").resources, threatOf(after)]).toEqual([1, 28]);
  });

  const tribute = (effects: Parameters<typeof bree>[0]) => {
    const made = bree(effects, { stage: "308036", staging: [{ code: "308020", progress: 7 }] });
    let run = { state: made.state, steps: [] } as Run;
    run = { state: resolveRecords(run.state, made.ctx, "308020", "constant", idOf(run.state, "308020")).state, steps: [] };
    return { made, state: run.state };
  };

  lineSpec("308020:A:3", "a full quest turns over instead of being defeated", (effects) => {
    const { made, state } = tribute(effects);
    const full = settle(updateCard(state, idOf(state, "308020"), { progress: 8 }), made.ctx, []);
    expect(codesIn(full, "victory")).toEqual([]);
    expect(card(full, "308020~back").face).toBe("B");
  });

  lineSpec("308020:B:2", "the first player takes control of Jack", (effects) => {
    const { made, state } = tribute(effects);
    const full = settle(updateCard(state, idOf(state, "308020"), { progress: 8 }), made.ctx, []);
    expect([card(full, "308020~back").zone, card(full, "308020~back").controller]).toEqual(["play", 0]);
  });

  lineSpec("308020:B:3", "Jack leaving play loses the game", (effects) => {
    const made = bree(effects, { stage: "308036", play: ["308020"] });
    const jack = updateCard(made.state, idOf(made.state, "308020"), { code: "308020~back", face: "B" });
    const found = jack.cards[idOf(jack, "308020~back")]!;
    const killed = settle(destroyAndAnnounce(jack, found, printedOf(made.cards, found.code), made.cards, []), made.ctx, []);
    expect(killed.lost).toBe(true);
  });

  lineSpec("308020:B:3", "a turned Jack who leaves play loses the game too", (effects) => {
    // Orc-eyes' attack would destroy Jack, an objective-ally, so he turns; then he is destroyed as an enemy.
    const made = bree(effects, { stage: "308035", staging: ["308019"], play: ["308020"] });
    const flipped = updateCard(made.state, idOf(made.state, "308020"), { code: "308020~back", face: "B", damage: 4 });
    const { run } = orcAttacks(made, flipped, "308020~back");
    const enemy = card(run.state, "308020~back~turned");
    expect([enemy.zone, run.state.lost]).toEqual(["engaged", false]);
    const dead = settle(destroyAndAnnounce(run.state, enemy, printedOf(made.cards, enemy.code), made.cards, []), made.ctx, []);
    expect([dead.lost, zoneOf(dead, "308020~back")]).toEqual([true, "removed"]);
  });
});
