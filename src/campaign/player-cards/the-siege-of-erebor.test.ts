// Rules: rr.response, rr.limits, rr.ranged, rr.ready, rr.destroy, rr.engaged (data/rules/entries.json).
// The player cards of The Siege of Erebor (A Long-extended Party, fan-made: docs/brief.md, Fan-made content) with a record of their own, each printed line tested from the words on the card
// (data/printed/player-cards.json, read against the publisher's pictures): Brand son of Bain 502993:A:1.
import { beforeAll, describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { updateCard } from "../../rules/core/state.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf, send, type Run, type Table } from "../../../test/harness/scene.ts";
import { attacking, choices, passAll, playerTableFor, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";

const BRAND = "502993";
const PAL = "pal";
const ALLY = "ally";
const FRAIL = "frail";
const WALL = "wall";

let base: Awaited<ReturnType<typeof starterBase>>;
const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([BRAND]))]);
  cards.set(FRAIL, definePrinted({ code: FRAIL, name: "Frail", type: "enemy", threat: 1, engagementCost: 40, attack: 1, defense: 0, health: 1 }));
  cards.set(WALL, definePrinted({ code: WALL, name: "Wall", type: "enemy", threat: 1, engagementCost: 40, attack: 1, defense: 9, health: 99 }));
  base = { ...starter, cards };
});

describe("Brand son of Bain (502993:A:1)", () => {
  // Two players: Brand, the Pal and an ally (all exhausted but Brand) for the first, the Pal and an ally (exhausted) for the second. Brand attacks `enemy`, engaged with `seat`; each enemy is engaged with a seat.
  function attacked(effects: readonly Effect[], engaged: readonly { code: string; seat: number }[], enemy: number): { tab: Table; run: Run } {
    const scene = table(effects, { seats: 2, heroes: [{ code: BRAND, seat: 0 }, { code: PAL, seat: 0 }, { code: PAL, seat: 1 }], allies: [{ code: ALLY, seat: 1 }, { code: ALLY, seat: 0 }], engaged });
    let state = scene.state;
    for (const id of [...(scene.ids[PAL] ?? []), ...(scene.ids[ALLY] ?? [])]) state = updateCard(state, id, { exhausted: true });
    const tab = { ...scene, state };
    const enemyId = (tab.ids[engaged[enemy]?.code ?? ""] ?? [])[engaged.slice(0, enemy).filter((entry) => entry.code === engaged[enemy]?.code).length] ?? "";
    return { tab, run: passAll(sendUnledgered(begin(attacking(tab.state)), { type: "DeclareAttackers", enemyId, attackerIds: [idsOf(tab, BRAND)] }, tab.ctx), tab.ctx) };
  }

  // "Ranged. Response: After Brand son of Bain attacks and destroys an enemy engaged with a player, ready one of that player's characters.": Brand (ranged) destroys the Frail engaged with the other player;
  // that player's Pal and ally are offered (Brand's own are not), and the ally chosen is readied.
  lineSpec("502993:A:1", "Brand son of Bain: after he destroys an enemy engaged with another player, ready one of that player's characters", (effects) => {
    const { tab, run: killed } = attacked(effects, [{ code: FRAIL, seat: 1 }], 0);
    const [mine = "", theirs = ""] = tab.ids[PAL] ?? [];
    const [theirAlly = "", myAlly = ""] = tab.ids[ALLY] ?? [];
    expect(killed.state.cards[idsOf(tab, FRAIL)]?.zone).not.toBe("engaged");
    expect(triggers(killed.state, tab)).toContain("502993:response:1");
    let run = send(killed, { type: "Trigger", cardId: idsOf(tab, BRAND), effectId: "502993:response:1" }, tab.ctx);
    expect(choices(run.state, tab).sort()).toEqual([theirs, theirAlly].sort());
    run = send(run, { type: "Choose", optionId: theirAlly }, tab.ctx);
    expect(run.state.cards[theirAlly]?.exhausted).toBe(false);
    expect([theirs, mine, myAlly].map((id) => run.state.cards[id]?.exhausted)).toEqual([true, true, true]);
  });

  // "engaged with a player" includes Brand's own player: the Frail engaged with the first seat offers that seat's characters (Brand, the Pal and the ally), not the other seat's.
  lineSpec("502993:A:1", "Brand son of Bain: an enemy engaged with his own player offers that player's characters", (effects) => {
    const { tab, run: killed } = attacked(effects, [{ code: FRAIL, seat: 0 }], 0);
    expect(triggers(killed.state, tab)).toContain("502993:response:1");
    const run = send(killed, { type: "Trigger", cardId: idsOf(tab, BRAND), effectId: "502993:response:1" }, tab.ctx);
    const [mine = "", theirs = ""] = tab.ids[PAL] ?? [];
    const [theirAlly = "", myAlly = ""] = tab.ids[ALLY] ?? [];
    expect(choices(run.state, tab).sort()).toEqual([idsOf(tab, BRAND), mine, myAlly].sort());
    expect(choices(run.state, tab)).not.toContain(theirs);
    expect(choices(run.state, tab)).not.toContain(theirAlly);
  });

  // "(Limit once per phase.)": Brand readies himself after the first kill, attacks again and destroys the second Frail: the Response is not offered a second time that phase.
  it("502993:A:1 Brand son of Bain: the Response is not offered again in the same phase", () => {
    const { tab, run: first } = attacked(EFFECTS, [{ code: FRAIL, seat: 0 }, { code: FRAIL, seat: 0 }], 0);
    let run = send(first, { type: "Trigger", cardId: idsOf(tab, BRAND), effectId: "502993:response:1" }, tab.ctx);
    run = send(run, { type: "Choose", optionId: idsOf(tab, BRAND) }, tab.ctx);
    expect(run.state.cards[idsOf(tab, BRAND)]?.exhausted).toBe(false);
    const second = tab.ids[FRAIL]?.[1] ?? "";
    expect(run.state.cards[second]?.zone).toBe("engaged");
    run = passAll(sendUnledgered(run, { type: "DeclareAttackers", enemyId: second, attackerIds: [idsOf(tab, BRAND)] }, tab.ctx), tab.ctx);
    expect(run.state.cards[second]?.zone).not.toBe("engaged");
    expect(triggers(run.state, tab)).not.toContain("502993:response:1");
  });

  // "destroys": the Wall engaged with a player survives the attack, so the Response is not offered.
  it("502993:A:1 Brand son of Bain: not offered when the enemy is not destroyed", () => {
    const { tab, run } = attacked(EFFECTS, [{ code: WALL, seat: 1 }], 0);
    expect(run.state.cards[idsOf(tab, WALL)]?.zone).toBe("engaged");
    expect(triggers(run.state, tab)).not.toContain("502993:response:1");
  });
});
