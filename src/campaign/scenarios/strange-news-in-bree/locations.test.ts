// Rules: rr.travel, rr.cost, rr.response, rr.shadow-effects, mec108.side-quests-in-play, faq.legolas-active-location, rr.the-word-choose (data/rules/entries.json). One test a line of the locations.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { codesIn, fightEnemy, finish, idOf, legalIntents, legalTargets, opening, run as step, send, type Run } from "../../../../test/harness/scene-kit.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { modifiedStat } from "../../../rules/core/modified-stat.ts";
import { destroyAndAnnounce } from "../../../rules/core/destroy.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { bree, card, TOWN, threatOf, type Made } from "./kit.ts";

const town = (progress = 8) => ({ code: TOWN, progress });
const progressOfTown = (state: Parameters<typeof card>[0]) => card(state, TOWN).progress;

/** The travel window over the layout: whether the location may be travelled to. */
const travelling = (made: Made): Run => ({ state: { ...made.state, ...opening("Travel") }, steps: [] });
const canTravel = (made: Made, code: string) => legalTargets(travelling(made).state, { type: "Travel" }, made.ctx).includes(idOf(made.state, code));
const travel = (made: Made, code: string) => finish(send(travelling(made), { type: "Travel", locationId: idOf(made.state, code) }, made.ctx), made.ctx);

/** The offers of a Response now open. */
const offered = (made: Made, run: Run) => legalIntents(run.state, made.ctx).filter((intent) => intent.type === "Trigger");

/** The one Response offered, used. */
const respond = (made: Made, run: Run) => {
  expect(offered(made, run)).toHaveLength(1);
  return finish(send(run, offered(made, run)[0]!, made.ctx), made.ctx).state;
};

/** A card with a Shadow effect dealt to an attack of the Bree Vigilante; `defender` is the hero. */
const shadowed = (effects: Parameters<typeof bree>[0], shadow: string, layout: Parameters<typeof bree>[1] = {}, enemy = "308024") => fightEnemy((more: Parameters<typeof bree>[1]) => bree(effects, more), shadow, enemy, { heroResources: 1, ...layout });

describe("308026 Dark Alleyway", () => {
  lineSpec("308026:A:1", "a Wolf-cult enemy destroyed while it is active puts 1 progress on the Town", (effects) => {
    const made = bree(effects, { active: "308026", staging: ["307041", town()] });
    const stalker = card(made.state, "307041");
    const after = finish({ state: settle(destroyAndAnnounce(made.state, stalker, printedOf(made.cards, stalker.code), made.cards, []), made.ctx, []), steps: [] }, made.ctx).state;
    expect([progressOfTown(after), card(after, "308026").progress]).toEqual([9, 0]);
  });

  lineSpec("308026:A:2", "travel discards a card a player and its enemies arrive", (effects) => {
    const made = bree(effects, { seats: 2, staging: ["308026", town()], deck: ["307040", "307024"] });
    const after = travel(made, "308026").state;
    expect([codesIn(after, "staging").includes("307040"), codesIn(after, "encounterDiscard")]).toEqual([true, ["307024"]]);
  });

  lineSpec("308026:A:3", "its Shadow raises threat by 3 or removes 1 progress from the Town", (effects) => {
    const fought = fightEnemy((more: Parameters<typeof bree>[1]) => bree(effects, more), "308026", "308024", { staging: [town(3)] }, { pick: () => "town" });
    expect([progressOfTown(fought.run.state), threatOf(fought.run.state)]).toEqual([2, 28]);
  });
});

describe("308027 Bree Market", () => {
  lineSpec("308027:A:1", "travelling there offers 1 progress a player on the Town, past the active location", (effects) => {
    const made = bree(effects, { seats: 2, staging: ["308027", town(3)], heroResources: 1 });
    const at = travel(made, "308027");
    const after = respond(made, at);
    expect([progressOfTown(after), card(after, "308027").progress]).toEqual([5, 0]);
    const full = bree(effects, { staging: ["308027", town(10)], heroResources: 1 });
    expect(offered(full, travel(full, "308027"))).toEqual([]);
  });

  lineSpec("308027:A:2", "every player pays 1 resource, or nobody travels", (effects) => {
    const made = bree(effects, { seats: 2, staging: ["308027", town()], heroResources: 1 });
    const after = travel(made, "308027").state;
    expect([card(after, "dh1").resources + card(after, "dh2").resources, card(after, "dh3").resources]).toEqual([1, 0]);
    const poor = bree(effects, { seats: 2, staging: ["308027", town()], heroResources: 1 });
    const broke = { ...poor, state: updateCard(poor.state, idOf(poor.state, "dh3"), { resources: 0 }) };
    expect(canTravel(poor, "308027")).toBe(true);
    expect(canTravel(broke, "308027")).toBe(false);
  });
});

describe("308028 Bree Guardhouse", () => {
  const explored = (effects: Parameters<typeof bree>[0], layout: Parameters<typeof bree>[1]) => {
    const made = bree(effects, layout);
    const state = step(made, made.state, { verb: "PlaceProgressOnNamed", name: "Bree Guardhouse", amount: 9 });
    return { made, run: { state, steps: [] } as Run };
  };

  lineSpec("308028:A:1", "explored, it offers 2 progress on the Town, on an active location first", (effects) => {
    const plain = explored(effects, { active: "308028", staging: [town(3)] });
    const taken = respond(plain.made, plain.run);
    expect(progressOfTown(taken)).toBe(5);
    // Explored in the staging area while Bree Market is active: its 2 progress goes on the Market first.
    const busy = explored(effects, { active: { code: "308027", progress: 0 }, staging: ["308028", town(3)] });
    const split = respond(busy.made, busy.run);
    expect([card(split, "308027").progress, progressOfTown(split)]).toEqual([2, 3]);
    const full = explored(effects, { active: "308028", staging: [town(10)] });
    expect(offered(full.made, full.run)).toEqual([]);
  });

  lineSpec("308028:A:2", "its Shadow gives the defender +1 Defense", (effects) => {
    const fought = shadowed(effects, "308028", {}, "307041");
    expect(card(fought.run.state, "dh1").damage).toBe(0);
  });
});

describe("308029 Town Square", () => {
  lineSpec("308029:A:1", "in the staging area, Wolf-cult enemies get +1 Threat and +1 Attack, once for two copies", (effects) => {
    const made = bree(effects, { staging: ["308029", "308029", "307041"] });
    const stalker = card(made.state, "307041");
    expect([modifiedStat(made.state, stalker, "threat", made.cards), modifiedStat(made.state, stalker, "attack", made.cards)]).toEqual([3, 4]);
    const away = bree(effects, { active: "308029", staging: ["307041"] });
    expect(modifiedStat(away.state, card(away.state, "307041"), "attack", away.cards)).toBe(3);
  });

  lineSpec("308029:A:2", "travel takes 2 progress from a side quest, and needs one that holds 2", (effects) => {
    const made = bree(effects, { staging: ["308029", town(3)] });
    const after = travel(made, "308029").state;
    expect([progressOfTown(after), card(after, "308029").zone]).toEqual([1, "activeLocation"]);
    expect(canTravel(bree(effects, { staging: ["308029", town(1)] }), "308029")).toBe(false);
    const two = bree(effects, { staging: ["308029", town(2)] });
    expect(canTravel(two, "308029")).toBe(true);
  });

  lineSpec("308029:A:3", "its Shadow removes 2 progress or gives the attacker +2 Attack", (effects) => {
    const fought = fightEnemy((more: Parameters<typeof bree>[1]) => bree(effects, more), "308029", "308024", { staging: [town(1)] });
    expect([card(fought.run.state, "dh1").damage, progressOfTown(fought.run.state)]).toEqual([2, 1]);
  });
});

describe("308030 Tavern", () => {
  lineSpec("308030:A:1", "its Threat is the heroes committed", (effects) => {
    const made = bree(effects, { staging: ["308030"] });
    const state = updateCard(updateCard(made.state, idOf(made.state, "dh1"), { committed: true }), idOf(made.state, "dh2"), { committed: true });
    let run: Run = { state: { ...made.state, ...opening("Quest") }, steps: [] };
    run = send(run, { type: "Commit", cardIds: [idOf(state, "dh1"), idOf(state, "dh2")] }, made.ctx);
    expect(modifiedStat(run.state, card(run.state, "308030"), "threat", made.cards)).toBe(2);
  });

  lineSpec("308030:A:2", "travel makes Bree Crowd attack the first player", (effects) => {
    const made = bree(effects, { seats: 2, firstPlayer: 1, staging: ["308030", "308022"] });
    const after = travel(made, "308030");
    expect([after.state.pendingAttack?.seat, card(after.state, "308022").zone]).toEqual([1, "staging"]);
  });

  lineSpec("308030:A:3", "its Shadow joins the staging area and places 2 progress, the active location first", (effects) => {
    const free = shadowed(effects, "308030", { staging: [town(3)] }).run.state;
    expect([card(free, "308030").zone, progressOfTown(free)]).toEqual(["staging", 5]);
    const busy = shadowed(effects, "308030", { staging: [town(3)], active: "308027" }).run.state;
    expect([card(busy, "308027").progress, progressOfTown(busy)]).toEqual([2, 3]);
  });

  lineSpec("308030:A:3", "its Shadow can explore The Prancing Pony, whose Forced effect then waits for the player before the attack goes on", (effects) => {
    const after = shadowed(effects, "308030", { staging: [town(3)], active: { code: "308021", progress: 2 }, discard: ["307040"] }).run.state;
    expect([card(after, "308021").zone, card(after, "308030").zone, progressOfTown(after), after.pendingAttack]).toEqual(["victory", "staging", 4, null]);
    expect(card(after, "307040").zone).toBe("staging");
  });
});

