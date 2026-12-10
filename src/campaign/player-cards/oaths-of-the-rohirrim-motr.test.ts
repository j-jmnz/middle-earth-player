// Rules: rr.response, rr.action, rr.attachment-cards, rr.explored, rr.first-player, rr.limits, rr.quest-phase (data/rules/entries.json).
// Rowan (305144), Woodmen's Outpost (305146), Lie of the Land (305147) and Hunting Dogs (305148) of Mustering of the Rohirrim (A Long-extended Party, fan-made: docs/brief.md, Mustering of the Rohirrim player card readings),
// written from their printed lines (data/printed/player-cards.json). The table kit is test/player-cards/motr-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { updateCard } from "../../rules/core/state.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf, type Run, type Table } from "../../../test/harness/scene.ts";
import { BEORN, BEORN2, DOGS, HILL, LIE, MARSH, OUTPOST, PAL, RING, ROWAN, SCOUT, SIGNPOST, TRINKET, offeredLater, table, used } from "../../../test/player-cards/motr-kit.ts";
import { attach, chooseIfAsked, choices, endRound, enter, hosts, passAll, passWhile, play, stat, triggers, sendUnledgered } from "../../../test/harness/player-table.ts";

describe("Rowan (305144:A:2)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: ROWAN, seat: 0 }, { code: BEORN, seat: 0 }], hand: [{ code: SIGNPOST, seat: 0 }, { code: SIGNPOST, seat: 0 }, { code: SIGNPOST, seat: 0 }, { code: RING, seat: 0 }], staging: [HILL, MARSH], ...extra });
  const placed = (tab: Table, run: Run, host: string, which = 0): Run => play(run, tab, tab.ids[SIGNPOST]?.[which] ?? "", host);

  // "Response: After you play an attachment on a location, add 1 resource to the pool of a hero you control. (Limit once per round.)": the player picks the hero.
  lineSpec("305144:A:2", "Rowan: after you play an attachment on a location, add 1 resource to a hero you control", (effects) => {
    const tab = table(effects, scene(), 0);
    const [rowan, beorn] = [idsOf(tab, ROWAN), idsOf(tab, BEORN)];
    let run = placed(tab, begin(tab.state), idsOf(tab, HILL));
    expect(triggers(run.state, tab)).toContain("305144:response:1");
    run = chooseIfAsked(used(run, tab, rowan, "305144:response:1"), tab, beorn);
    expect(run.state.cards[beorn]?.resources).toBe(1);
    expect(run.state.cards[rowan]?.resources).toBe(0);
  });

  // The attachment goes on a hero, not a location: nothing is heard.
  it("305144:A:2 Rowan: an attachment played on a hero is not heard", () => {
    const tab = table(EFFECTS, scene(), 0);
    const run = play(begin(tab.state), tab, idsOf(tab, RING), idsOf(tab, BEORN));
    expect(triggers(run.state, tab)).not.toContain("305144:response:1");
  });

  // "(Limit once per round.)": the second attachment on a location the same round is not heard; after the round ends and the next planning phase begins it is.
  it("305144:A:2 Rowan: once per round, again after the round ends", () => {
    const tab = table(EFFECTS, scene(), 0);
    const [rowan, beorn] = [idsOf(tab, ROWAN), idsOf(tab, BEORN)];
    let run = chooseIfAsked(used(placed(tab, begin(tab.state), idsOf(tab, HILL)), tab, rowan, "305144:response:1"), tab, beorn);
    run = passAll(run, tab.ctx, { responses: true });
    const same = placed(tab, run, idsOf(tab, MARSH), 1);
    expect(triggers(same.state, tab)).not.toContain("305144:response:1");
    const next = enter(endRound(passAll(same, tab.ctx, { responses: true }).state, tab).state, tab, "planning");
    expect(next.state.round).toBeGreaterThan(run.state.round);
    const again = placed(tab, next, idsOf(tab, MARSH), 2);
    expect(triggers(again.state, tab)).toContain("305144:response:1");
  });

  // Only the controller's own play is heard: a second player's attachment on a location gives Rowan's player nothing.
  it("305144:A:2 Rowan: another player's attachment is not heard", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: ROWAN, seat: 0 }, { code: PAL, seat: 1 }], hand: [{ code: SIGNPOST, seat: 1 }], staging: [HILL] }, 0);
    const run = play(begin({ ...tab.state, firstPlayer: 1, activeSeat: 1 }), tab, idsOf(tab, SIGNPOST), idsOf(tab, HILL));
    expect(triggers(run.state, tab)).not.toContain("305144:response:1");
  });

  // Moving an attachment (Lie of the Land) is no play: Rowan does not hear it.
  it("305144:A:2 Rowan: an attachment moved to another location is not a play", () => {
    const base = table(EFFECTS, { heroes: [{ code: ROWAN, seat: 0 }, { code: BEORN, seat: 0 }], allies: [{ code: SCOUT, seat: 0 }, { code: LIE, seat: 0 }], staging: [HILL, MARSH] }, 0);
    const tab = attach(base, [[idsOf(base, LIE), idsOf(base, HILL)]]);
    let run = used(begin(tab.state), tab, idsOf(tab, LIE), "305147:action:1");
    run = chooseIfAsked(run, tab, "move");
    run = chooseIfAsked(run, tab, idsOf(tab, MARSH));
    expect(run.state.cards[idsOf(tab, LIE)]?.host).toBe(idsOf(tab, MARSH));
    expect(offeredLater(run, tab).offered).not.toContain("305144:response:1");
  });
});

describe("Rowan (305144:A:3)", () => {
  const scene = () => table(EFFECTS, { seats: 2, start: "quest", heroes: [{ code: ROWAN, seat: 0 }, { code: PAL, seat: 1 }] }, 0);

  // "Quest Action: Choose a player to take control of the first player token. Each player can only be chosen once per game.": the token moves to the chosen player, who then holds it.
  lineSpec("305144:A:3", "Rowan: a Quest action hands the first player token to another player, once each per game", (effects) => {
    const tab = table(effects, { seats: 2, start: "quest", heroes: [{ code: ROWAN, seat: 0 }, { code: PAL, seat: 1 }] }, 0);
    const rowan = idsOf(tab, ROWAN);
    expect(tab.state.firstPlayer).toBe(0);
    let run = used(begin(tab.state), tab, rowan, "305144:action:1");
    expect(run.state.firstPlayer).toBe(1);
    // The second player was chosen; the first player (seat 0) now is a legal choice, once. The action window stays with Rowan's player: no state is set by hand between the two uses.
    expect(run.state.activeSeat).toBe(0);
    run = used(run, tab, rowan, "305144:action:1");
    expect(run.state.firstPlayer).toBe(0);
    // Both were chosen: the action is no longer offered.
    expect(triggers(run.state, tab)).not.toContain("305144:action:1");
  });

  it("305144:A:3 Rowan: not offered outside the Quest phase or with no other player", () => {
    const quest = scene();
    expect(triggers(begin(quest.state).state, quest)).toContain("305144:action:1");
    expect(triggers(enter(quest.state, quest, "planning").state, quest)).not.toContain("305144:action:1");
    const solo = table(EFFECTS, { start: "quest", heroes: [{ code: ROWAN, seat: 0 }] }, 0);
    expect(triggers(begin(solo.state).state, solo)).not.toContain("305144:action:1");
  });
});

describe("Woodmen's Outpost (305146:A:1, A:2)", () => {
  // "Attach to a location. Limit 1 per location.": the staged and the active location, and a location that has an Outpost is not a host.
  lineSpec("305146:A:1", "Woodmen's Outpost: attaches to a location, a second one has no host on the same location", (effects) => {
    const tab = table(effects, { heroes: [{ code: PAL, seat: 0 }], staging: [HILL], active: MARSH, hand: [{ code: OUTPOST, seat: 0 }, { code: OUTPOST, seat: 0 }] });
    const [first = "", second = ""] = tab.ids[OUTPOST] ?? [];
    const locations = [...(tab.ids[HILL] ?? []), ...(tab.ids[MARSH] ?? [])].sort();
    expect(hosts(tab, first)).toEqual(locations);
    const run = play(begin(tab.state), tab, first, idsOf(tab, HILL));
    expect(run.state.cards[first]?.host).toBe(idsOf(tab, HILL));
    expect(hosts(tab, second, run.state)).toEqual([idsOf(tab, MARSH)]);
  });

  it("305146:A:1 Woodmen's Outpost: a second one has no host on a location that holds one, and has one on another", () => {
    const tab = table(EFFECTS, { heroes: [{ code: PAL, seat: 0 }], staging: [HILL, MARSH], hand: [{ code: OUTPOST, seat: 0 }, { code: OUTPOST, seat: 0 }] });
    const [first = "", second = ""] = tab.ids[OUTPOST] ?? [];
    const run = play(begin(tab.state), tab, first, idsOf(tab, HILL));
    expect(hosts(tab, second, run.state)).toEqual([idsOf(tab, MARSH)]);
  });

  const quested = (tab: Table): Run => {
    const run = sendUnledgered(begin(tab.state), { type: "Commit", cardIds: [idsOf(tab, BEORN)] }, tab.ctx);
    return passAll(sendUnledgered(sendUnledgered(run, { type: "Pass" }, tab.ctx), { type: "Pass" }, tab.ctx), tab.ctx);
  };
  const outpost = (effects: typeof EFFECTS, progress: number) => {
    const scene = table(effects, { seats: 2, start: "quest", heroes: [{ code: BEORN, seat: 0 }, { code: PAL, seat: 1 }], allies: [{ code: OUTPOST, seat: 0 }], active: HILL }, 0);
    const location = idsOf(scene, HILL);
    return { tab: attach({ ...scene, state: { ...updateCard(scene.state, location, { progress }), firstPlayer: 1 } }, [[idsOf(scene, OUTPOST), location]]), location };
  };

  // "Response: After attached location is explored, each character controlled by the first player gets +1 Attack and +1 Defense until the end of the round.": the first player is the second seat.
  lineSpec("305146:A:2", "Woodmen's Outpost: when its location is explored, the first player's characters get +1 Attack and +1 Defense for the round", (effects) => {
    const { tab, location } = outpost(effects, 2);
    const [beorn, pal] = [idsOf(tab, BEORN), idsOf(tab, PAL)];
    const before = [stat(tab.state, tab, pal, "attack"), stat(tab.state, tab, pal, "defense"), stat(tab.state, tab, beorn, "attack")];
    let run = quested(tab);
    expect(run.state.cards[location]?.zone).not.toBe("activeLocation");
    run = used(run, tab, idsOf(tab, OUTPOST), "305146:response:1");
    expect([stat(run.state, tab, pal, "attack"), stat(run.state, tab, pal, "defense")]).toEqual([(before[0] ?? 0) + 1, (before[1] ?? 0) + 1]);
    expect(stat(run.state, tab, beorn, "attack")).toBe(before[2]);
    // Just after the round ends the bonus is gone.
    const over = endRound(run.state, tab);
    expect(stat(over.state, tab, pal, "attack")).toBe(before[0]);
  });

  it("305146:A:2 Woodmen's Outpost: not offered while the location is not explored", () => {
    const { tab, location } = outpost(EFFECTS, 0);
    const run = quested(tab);
    expect(run.state.cards[location]?.zone).toBe("activeLocation");
    expect(offeredLater(run, tab).offered).not.toContain("305146:response:1");
  });
});

describe("Lie of the Land (305147:A:1, A:2)", () => {
  const scene = (effects: typeof EFFECTS, progress = 0, allies = [{ code: SCOUT, seat: 0 }]) => {
    const tab = table(effects, { heroes: [{ code: BEORN, seat: 0 }], allies: [...allies, { code: LIE, seat: 0 }], staging: [HILL, MARSH] }, 0);
    const hill = idsOf(tab, HILL);
    return attach({ ...tab, state: updateCard(tab.state, hill, { progress }) }, [[idsOf(tab, LIE), hill]]);
  };

  // "Attach to a location.": a staged location, not a hero.
  lineSpec("305147:A:1", "Lie of the Land: attaches to a location", (effects) => {
    const tab = table(effects, { heroes: [{ code: BEORN, seat: 0 }], staging: [HILL], hand: [{ code: LIE, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, LIE))).toEqual([idsOf(tab, HILL)]);
  });

  // "Exhaust a Scout character to place 1 progress on attached location. If that location is not explored by this effect, you may attach Lie of the Land to another location.": the Scout exhausts, the progress is placed, and the player moves the card.
  lineSpec("305147:A:2", "Lie of the Land: exhaust a Scout for 1 progress, then move to another location", (effects) => {
    const tab = scene(effects);
    const [hill, marsh, lie, scout] = [idsOf(tab, HILL), idsOf(tab, MARSH), idsOf(tab, LIE), idsOf(tab, SCOUT)];
    let run = used(begin(tab.state), tab, lie, "305147:action:1");
    expect(run.state.cards[scout]?.exhausted).toBe(true);
    expect(run.state.cards[hill]?.progress).toBe(1);
    expect(choices(run.state, tab)).toEqual(expect.arrayContaining(["move", "stay"]));
    run = chooseIfAsked(chooseIfAsked(run, tab, "move"), tab, marsh);
    expect(run.state.cards[lie]?.host).toBe(marsh);
  });

  it("305147:A:2 Lie of the Land: the player may keep it where it is", () => {
    const tab = scene(EFFECTS);
    const run = chooseIfAsked(used(begin(tab.state), tab, idsOf(tab, LIE), "305147:action:1"), tab, "stay");
    expect(run.state.cards[idsOf(tab, LIE)]?.host).toBe(idsOf(tab, HILL));
  });

  // The progress explores the location (2 of 3 already there): no question is asked, and Lie of the Land goes with its host.
  it("305147:A:2 Lie of the Land: a location explored by the progress asks no question", () => {
    const tab = scene(EFFECTS, 2);
    const run = used(begin(tab.state), tab, idsOf(tab, LIE), "305147:action:1");
    expect(run.state.cards[idsOf(tab, HILL)]?.zone).toBe("encounterDiscard");
    expect(run.state.window?.kind).not.toBe("choose");
    expect(run.state.cards[idsOf(tab, LIE)]?.zone).toBe("discard");
  });

  // The cost is a ready Scout: with none in play, or only an exhausted one, the Action is not offered.
  it("305147:A:2 Lie of the Land: not offered with no ready Scout", () => {
    const tab = scene(EFFECTS, 0, []);
    expect(triggers(begin(tab.state).state, tab)).not.toContain("305147:action:1");
    const tired = { ...tab, state: updateCard(scene(EFFECTS).state, idsOf(scene(EFFECTS), SCOUT), { exhausted: true }) };
    expect(triggers(tired.state, tired)).not.toContain("305147:action:1");
  });
});

describe("Hunting Dogs (305148:A:2, A:3)", () => {
  const scene = (effects: typeof EFFECTS, withAttachment: boolean) => {
    const base = table(effects, { seats: 2, start: "quest", heroes: [{ code: BEORN, seat: 0 }, { code: BEORN2, seat: 1 }], allies: [{ code: DOGS, seat: 0 }, ...(withAttachment ? [{ code: SIGNPOST, seat: 0 }] : [])], active: HILL }, 0);
    const location = idsOf(base, HILL);
    const tab = { ...base, state: updateCard(updateCard(base.state, location, { progress: 2 }), idsOf(base, DOGS), { exhausted: true }) };
    return withAttachment ? attach(tab, [[idsOf(tab, SIGNPOST), location]]) : tab;
  };
  const quested = (tab: Table): Run => {
    const run = sendUnledgered(begin(tab.state), { type: "Commit", cardIds: [idsOf(tab, BEORN)] }, tab.ctx);
    return passAll(sendUnledgered(sendUnledgered(run, { type: "Pass" }, tab.ctx), { type: "Pass" }, tab.ctx), tab.ctx);
  };

  // "Response: After a location with an attachment is explored, ready Hunting Dogs.": the active location with an attachment is explored by the quest.
  lineSpec("305148:A:3", "Hunting Dogs: ready after a location with an attachment is explored", (effects) => {
    const tab = scene(effects, true);
    const run = passWhile(quested(tab), tab, (next) => !triggers(next.state, tab).includes("305148:response:1") && next.state.window?.kind === "response", 6);
    expect(run.state.cards[idsOf(tab, HILL)]?.zone).not.toBe("activeLocation");
    expect(triggers(run.state, tab)).toContain("305148:response:1");
    expect(used(run, tab, idsOf(tab, DOGS), "305148:response:1").state.cards[idsOf(tab, DOGS)]?.exhausted).toBe(false);
  });

  it("305148:A:3 Hunting Dogs: a location with no attachment gives nothing", () => {
    const tab = scene(EFFECTS, false);
    const run = quested(tab);
    expect(run.state.cards[idsOf(tab, HILL)]?.zone).not.toBe("activeLocation");
    expect(offeredLater(run, tab).offered).not.toContain("305148:response:1");
  });

  // A location in the staging area is explored by Lie of the Land's own progress: the Lie it carries is the attachment, and the Dogs hear it.
  it("305148:A:3 Hunting Dogs: a location explored in the staging area is heard", () => {
    const base = table(EFFECTS, { heroes: [{ code: BEORN, seat: 0 }], allies: [{ code: DOGS, seat: 0 }, { code: SCOUT, seat: 0 }, { code: LIE, seat: 0 }], staging: [HILL] }, 0);
    const hill = idsOf(base, HILL);
    const tab = attach({ ...base, state: updateCard(updateCard(base.state, hill, { progress: 2 }), idsOf(base, DOGS), { exhausted: true }) }, [[idsOf(base, LIE), hill]]);
    const run = used(begin(tab.state), tab, idsOf(tab, LIE), "305147:action:1");
    expect(run.state.cards[hill]?.zone).toBe("encounterDiscard");
    expect(offeredLater(run, tab).offered).toContain("305148:response:1");
  });

  // Ready Hunting Dogs have nothing to ready: the Response is not offered.
  it("305148:A:3 Hunting Dogs: not offered when the Dogs are already ready", () => {
    const base = table(EFFECTS, { heroes: [{ code: BEORN, seat: 0 }], allies: [{ code: DOGS, seat: 0 }, { code: SCOUT, seat: 0 }, { code: LIE, seat: 0 }], staging: [HILL] }, 0);
    const hill = idsOf(base, HILL);
    const tab = attach({ ...base, state: updateCard(base.state, hill, { progress: 2 }) }, [[idsOf(base, LIE), hill]]);
    // The Dogs are a Scout too: the player names the Scout that pays.
    const run = chooseIfAsked(used(begin(tab.state), tab, idsOf(tab, LIE), "305147:action:1"), tab, idsOf(tab, SCOUT));
    expect(run.state.cards[hill]?.zone).toBe("encounterDiscard");
    expect(run.state.cards[idsOf(tab, DOGS)]?.exhausted).toBe(false);
    expect(offeredLater(run, tab).offered).not.toContain("305148:response:1");
  });

  // "Cannot have attachments.": the host list of an attachment leaves the Dogs out.
  lineSpec("305148:A:2", "Hunting Dogs: cannot have attachments", (effects) => {
    const tab = table(effects, { heroes: [{ code: BEORN, seat: 0 }], allies: [{ code: DOGS, seat: 0 }], hand: [{ code: TRINKET, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, TRINKET))).not.toContain(idsOf(tab, DOGS));
  });
});
