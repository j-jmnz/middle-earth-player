// Rules: alep.last-gasp, rr.surge, rr.forced, rr.then, rr.the-word-choose, docs/brief.md (Considered to be engaged) (data/rules/entries.json). One test a line of Bree Crowd, the Bree enemies and the treacheries.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { codesIn, fightEnemy, finish, idOf, legalIntents, opened, opening, revealFromTop, revealedTop, run as step, send, zoneOf, type Run } from "../../../../test/harness/scene-kit.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";
import { destroyAndAnnounce } from "../../../rules/core/destroy.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { bree, card, has, TOWN, threatOf } from "./kit.ts";

const town = (progress = 8) => ({ code: TOWN, progress });
const wolves = (progress = 4) => ({ code: TOWN, progress, upgraded: true as const });
const progressOfTown = (state: Parameters<typeof card>[0]) => card(state, TOWN).progress;
const resources = (state: Parameters<typeof card>[0]) => card(state, "dh1").resources + card(state, "dh2").resources;
const damage = (state: Parameters<typeof card>[0]) => card(state, "dh1").damage + card(state, "dh2").damage;

/** The Bree Crowd's side B stays in the staging area: the card with its side B code. */
const panicked = (effects: Parameters<typeof bree>[0], layout: Parameters<typeof bree>[1]) => {
  const made = bree(effects, layout);
  return { ...made, state: opened(made, updateCard(made.state, idOf(made.state, "308022"), { code: "308022~back", face: "B" })).state };
};

const shadowed = (effects: Parameters<typeof bree>[0], shadow: string, layout: Parameters<typeof bree>[1] = {}, enemy = "308024", pick?: () => string) =>
  fightEnemy((more: Parameters<typeof bree>[1]) => bree(effects, more), shadow, enemy, { heroResources: 1, ...layout }, pick ? { pick } : {}).run.state;

describe("308022 Bree Crowd", () => {
  const facts = (state: Parameters<typeof card>[0]) => ["cannotLeaveStaging", "cannotBeEngaged", "cannotTakeDamage"].map((flag) => has(state, state.cards[Object.keys(state.cards).find((id) => state.cards[id]?.code.startsWith("308022"))!]!.code, flag as "cannotTakeDamage"));

  lineSpec("308022:A:1", "1 Threat a player, and it stays", (effects) => {
    const made = bree(effects, { seats: 2, staging: ["308022"] });
    expect(stagingThreat(made.state, made.cards)).toBe(2);
    expect(facts(made.state)).toEqual([true, true, true]);
  });

  lineSpec("308022:B:1", "2 Threat a player on the Panicked side, and it stays", (effects) => {
    const made = panicked(effects, { seats: 2, staging: ["308022"] });
    expect(stagingThreat(made.state, made.cards)).toBe(4);
    expect(facts(made.state)).toEqual([true, true, true]);
  });

  lineSpec("308022:B:2", "it attacks each player at 35 threat or more from the staging area, and no other", (effects) => {
    const attacked = (threat: number) => {
      const made = panicked(effects, { threat: [threat, threat], staging: ["308022"] });
      let run: Run = { state: { ...made.state, ...opening("Encounter") }, steps: [] };
      run = send(run, { type: "DeclineEngage" }, made.ctx);
      for (let guard = 0; guard < 4 && run.state.window?.kind !== "defense"; guard += 1) {
        const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass");
        if (!pass) break;
        run = send(run, pass, made.ctx);
      }
      return run.state.window?.kind === "defense";
    };
    expect([attacked(35), attacked(34)]).toEqual([true, false]);
  });
});

describe("308023 Control the Town", () => {
  lineSpec("308023:A:1", "the Bree side keeps at most 10, and takes 6 as it comes up", (effects) => {
    const made = bree(effects, { staging: [town(8)] });
    expect(progressOfTown(step(made, made.state, { verb: "PlaceProgressOnNamed", name: "Control the Town", amount: 9 }))).toBe(10);
    const back = bree(effects, { staging: [wolves(10), "308022"] });
    const up = step(back, back.state, { verb: "BreeFlipTown" }, { sourceId: idOf(back.state, TOWN) });
    expect([card(up, TOWN).face, progressOfTown(up)]).toEqual(["A", 6]);
  });

  lineSpec("308023:A:2", "empty, the Bree side flips with Bree Crowd", (effects) => {
    const made = bree(effects, { staging: [town(2), "308022"] });
    const after = step(made, made.state, { verb: "RemoveProgressFrom", amount: 2, named: "Control the Town" });
    expect([card(after, TOWN).face, codesIn(after, "staging").includes("308022~back")]).toEqual(["B", true]);
  });

  lineSpec("308023:B:1", "the Wolf-cult side takes 4 as it comes up", (effects) => {
    const made = bree(effects, { staging: [town(1), "308022"] });
    expect(progressOfTown(step(made, made.state, { verb: "RemoveProgressFrom", amount: 1, named: "Control the Town" }))).toBe(4);
  });

  lineSpec("308023:B:2", "removing more than it holds raises each player's threat by 1", (effects) => {
    const made = bree(effects, { seats: 2, staging: [wolves(1), "308022"] });
    const over = step(made, made.state, { verb: "RemoveProgressFrom", amount: 3, named: "Control the Town" });
    expect([threatOf(over, 0), threatOf(over, 1)]).toEqual([29, 29]);
    const exact = step(made, made.state, { verb: "RemoveProgressFrom", amount: 1, named: "Control the Town" });
    expect([threatOf(exact, 0), threatOf(exact, 1)]).toEqual([28, 28]);
  });

  lineSpec("308023:B:3", "at 10 progress the Wolf-cult side offers to turn Bree's back up", (effects) => {
    const made = bree(effects, { staging: [wolves(8), "308022"] });
    let run: Run = { state: step(made, made.state, { verb: "PlaceProgressOnNamed", name: "Control the Town", amount: 1 }), steps: [] };
    expect(legalIntents(run.state, made.ctx).some((intent) => intent.type === "Trigger")).toBe(false);
    run = { state: step(made, run.state, { verb: "PlaceProgressOnNamed", name: "Control the Town", amount: 1 }), steps: [] };
    const response = legalIntents(run.state, made.ctx).filter((intent) => intent.type === "Trigger");
    expect(response).toHaveLength(1);
    const after = finish(send(run, response[0]!, made.ctx), made.ctx).state;
    expect([card(after, TOWN).face, progressOfTown(after), codesIn(after, "staging").includes("308022")]).toEqual(["A", 6, true]);
  });
});

describe("308024 Bree Vigilante and 308025 Shady Collector", () => {
  const engage = (effects: Parameters<typeof bree>[0], layout: Parameters<typeof bree>[1], option: string) => {
    const made = bree(effects, { staging: ["308024"], ...layout });
    let run: Run = { state: { ...made.state, ...opening("Encounter") }, steps: [] };
    run = send(run, { type: "Engage", enemyId: idOf(run.state, "308024") }, made.ctx);
    const offered: string[] = [];
    run = finish(run, made.ctx, (state) => {
      if (state.window?.kind !== "choose") return "";
      offered.push(...state.window.options);
      return state.window.options.includes(option) ? option : state.window.options[0]!;
    });
    return { state: run.state, offered };
  };

  lineSpec("308024:A:2", "engaging it deals 2 damage to a Wolf-cult enemy that can take it, or to a character", (effects) => {
    const enemy = engage(effects, { engaged: [{ code: "307043", seat: 0 }] }, "enemy");
    expect([zoneOf(enemy.state, "307043"), damage(enemy.state)]).not.toEqual(["engaged", 0]);
    // Orc-eyes is considered engaged at stage 3 and takes no damage, so only the character is offered.
    const orc = engage(effects, { stage: "308036", staging: ["308024", "308019"] }, "character");
    expect([orc.offered.includes("enemy"), damage(orc.state)]).toEqual([false, 2]);
  });

  lineSpec("308024:A:3", "its Shadow deals 1 damage to the attacker and the defender", (effects) => {
    const after = shadowed(effects, "308024", {}, "307043");
    expect([card(after, "307043").damage, card(after, "dh1").damage > 0]).toEqual([1, true]);
  });

  lineSpec("308025:A:1", "its Last Gasp discards 1 resource from a hero and removes 2 progress", (effects) => {
    const made = bree(effects, { engaged: [{ code: "308025", seat: 0 }], staging: [town(8)], heroResources: 1 });
    const foe = card(made.state, "308025");
    const after = finish({ state: settle(destroyAndAnnounce(made.state, foe, printedOf(made.cards, foe.code), made.cards, []), made.ctx, []), steps: [] }, made.ctx).state;
    expect([resources(after), progressOfTown(after)]).toEqual([1, 6]);
  });
});

describe("308031 Riot!", () => {
  lineSpec("308031:A:1", "Bree Crowd attacks each player in turn order", (effects) => {
    const made = bree(effects, { seats: 2, staging: ["308022"] });
    const after = revealedTop(made, "308031");
    expect([after.pendingAttack?.seat, after.pendingAttack?.enemyId]).toEqual([0, idOf(after, "308022")]);
  });

  lineSpec("308031:A:2", "its Shadow triggers the attacker's Last Gasp", (effects) => {
    const after = shadowed(effects, "308031", { staging: [town(8)] }, "308025");
    expect([progressOfTown(after), card(after, "308025").zone]).toEqual([6, "engaged"]);
  });
});

describe("308032 Rumors of Gaur", () => {
  lineSpec("308032:A:1", "each player resolves their engaged Wolf-cult enemies' Last Gasps, and with none it surges", (effects) => {
    const made = bree(effects, { seats: 2, engaged: [{ code: "308025", seat: 0 }, { code: "307041", seat: 0 }, { code: "308024", seat: 1 }], staging: [town(8)], heroResources: 1 });
    const gasped = revealedTop(made, "308032");
    expect([progressOfTown(gasped), damage(gasped), resources(gasped)]).toEqual([6, 2, 1]);
    // Quest staging: one player reveals one card, and a second when the first surges.
    const staged = (engaged: string) => {
      const table = bree(effects, { engaged: [{ code: engaged, seat: 0 }], staging: [town(8)], deck: ["308032", "308033"] });
      let run: Run = { state: { ...table.state, ...opening("Quest") }, steps: [] };
      run = send(run, { type: "Commit", cardIds: [table.hero] }, table.ctx);
      run = send(run, { type: "Pass" }, table.ctx);
      return finish(run, table.ctx).steps.filter((entry) => entry.kind === "reveal").length;
    };
    expect([staged("308024"), staged("308025")]).toEqual([2, 1]);
  });

  lineSpec("308032:A:2", "its Shadow gives +1 Attack while Bree holds the town, +3 while the Wolf-cult does", (effects) => {
    const bree1 = shadowed(effects, "308032", { staging: [town(8)] }, "307041");
    const wolf = shadowed(effects, "308032", { staging: [wolves(4)] }, "307041");
    expect([card(bree1, "dh1").damage, card(wolf, "dh1").damage]).toEqual([2, 4]);
  });
});

describe("308033 All According to Plan", () => {
  lineSpec("308033:A:1", "the first player removes all the Town's progress or takes that much damage", (effects) => {
    const revealed = (option: string) => {
      const made = bree(effects, { staging: [town(3)] });
      const steps: never[] = [];
      const top = revealFromTop(made.state, made.ctx, "308033", steps);
      return finish({ state: top.state, steps }, made.ctx, (state) => (state.window?.kind === "choose" ? (state.window.options.includes(option) ? option : state.window.options[0]!) : "")).state;
    };
    const taken = revealed("town");
    expect([progressOfTown(taken), damage(taken)]).toEqual([4, 0]);
    const hurt = revealed("damage");
    expect([progressOfTown(hurt), damage(hurt)]).toEqual([3, 3]);
  });

  lineSpec("308033:A:2", "its Shadow removes 2 progress", (effects) => {
    expect(progressOfTown(shadowed(effects, "308033", { staging: [town(8)] }))).toBe(6);
  });
});
