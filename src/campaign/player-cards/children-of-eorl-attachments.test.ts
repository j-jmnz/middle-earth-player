// Rules: rr.attachment-cards, rr.restricted (data/rules/entries.json).
// The Children of Eorl attachments written from their printed text (data/printed/player-cards.json, read against the publisher's pictures; A Long-extended Party, docs/scenarios/oaths-of-the-rohirrim.md):
// Light-footed Steed 300016:A:1 only. The rest of the box's lines have no record yet (the engine half is the next step), so every intent goes through sendUnledgered.
import { beforeAll, describe, expect } from "vitest";

import { hasKeyword } from "../../rules/core/keywords.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf } from "../../../test/harness/scene.ts";
import { hosts, play, playerTableFor } from "../../../test/harness/player-table.ts";

const STEED = "300016";
// Thengel (Spirit, Rohan) and Herubrand (Tactics, Rohan) are Rohan heroes; Ingold (Gondor) is not. Deeping Bowman is a Rohan ally.
const THENGEL = "300003";
const HERUBRAND = "300004";
const INGOLD = "300001";
const BOWMAN = "300005";

let base: Awaited<ReturnType<typeof starterBase>>;

const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  base = { ...starter, cards: new Map([...starter.cards, ...(await loadPrinted([STEED, THENGEL, HERUBRAND, INGOLD, BOWMAN]))]) };
});

describe("Light-footed Steed (300016:A:1)", () => {
  // "Attach to a Rohan hero. Restricted.": Thengel and Herubrand are offered; Ingold (Gondor) and the Rohan ally are not. It has the restricted keyword.
  lineSpec("300016:A:1", "Light-footed Steed: Attach to a Rohan hero", (effects) => {
    const tab = table(effects, { heroes: [{ code: THENGEL, seat: 0 }, { code: HERUBRAND, seat: 0 }, { code: INGOLD, seat: 0 }], allies: [{ code: BOWMAN, seat: 0 }], hand: [{ code: STEED, seat: 0 }] });
    const steed = idsOf(tab, STEED);
    expect(hosts(tab, steed)).toEqual([idsOf(tab, THENGEL), idsOf(tab, HERUBRAND)].sort());
    const run = play(begin(tab.state), tab, steed, idsOf(tab, HERUBRAND));
    expect(run.state.cards[steed]?.host).toBe(idsOf(tab, HERUBRAND));
    expect(hasKeyword(run.state, steed, "restricted", tab.ctx.cards)).toBe(true);
  });
});

