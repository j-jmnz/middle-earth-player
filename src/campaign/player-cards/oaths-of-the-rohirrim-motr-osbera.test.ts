// Rules: rr.constant-ability, rr.play-and-put-into-play, rr.the-word-choose (data/rules/entries.json, alep.faq-305145).
// Osbera (305145) of Mustering of the Rohirrim (A Long-extended Party, fan-made: docs/brief.md, Mustering of the Rohirrim player card readings): the printed resource icon she shows (the readers of a printed icon:
// Scroll of Isildur 06142, Théoden 06134) and the side her controller chooses as she enters play. The table kit is test/player-cards/motr-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { updateCard } from "../../rules/core/state.ts";
import { grantedSecrecy } from "../../rules/families/misc/cost.ts";
import { playCost } from "../../rules/player/attach.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { begin, idsOf, type Run, type Table } from "../../../test/harness/scene.ts";
import { FOE, MYSTIC, OSBERA, SAGE, table } from "../../../test/player-cards/motr-kit.ts";
import { chooseIfAsked, choices, discarded, passAll, play, sendUnledgered, stat } from "../../../test/harness/player-table.ts";

const SCROLL = "06142";
const THEODEN = "06134";
const FORTUNE = "01054";

const faceOf = (run: Run, tab: Table, id = idsOf(tab, OSBERA)): string | undefined => run.state.cards[id]?.face;
const showing = (tab: Table, face: "A" | "B"): Table => ({ ...tab, state: syncConstants(updateCard(tab.state, idsOf(tab, OSBERA), { face }), tab.ctx) });

describe("Osbera (305145:B:1): the printed sphere of the side she shows", () => {
  // "Reduce the cost to play Scroll of Isildur by 1 for each hero you control with a printed Lore resource icon.": Osbera counts on her front (Lore) and not on her back (Tactics).
  it("305145:B:1 Osbera: Scroll of Isildur counts her as printed Lore on her front only", () => {
    const scene = (face: "A" | "B") => showing(table(EFFECTS, { heroes: [{ code: OSBERA, seat: 0 }, { code: SAGE, seat: 0 }], hand: [{ code: SCROLL, seat: 0 }], engaged: [{ code: FOE, seat: 0 }] }, 0), face);
    const cost = (tab: Table) => playCost(tab.state, idsOf(tab, SCROLL), 0, tab.ctx, idsOf(tab, SAGE));
    const front = cost(scene("A"));
    expect(front).not.toBeNull();
    expect(cost(scene("B"))).toBe((front ?? 0) + 1);
  });

  // "Each hero with a printed Tactics resource icon gets +1 Willpower.": Osbera gets it on her back and not on her front.
  it("305145:B:1 Osbera: Théoden's Willpower reaches her on her back only", () => {
    const scene = (face: "A" | "B") => showing(table(EFFECTS, { heroes: [{ code: OSBERA, seat: 0 }, { code: THEODEN, seat: 0 }], engaged: [{ code: FOE, seat: 0 }] }, 0), face);
    const front = scene("A");
    const back = scene("B");
    expect(stat(back.state, back, idsOf(back, OSBERA), "willpower")).toBe(stat(front.state, front, idsOf(front, OSBERA), "willpower") + 1);
  });
});

describe("Osbera (305145:B:1): Leaf Brooch reads the sphere she shows", () => {
  // Leaf Brooch (08034:A:2): "the first event of the attached hero's sphere each round gets Secrecy 1": on her back (Tactics) a Tactics event gets it, on her front (Lore) a Lore event does.
  const THICKET = "01036";
  const RUNES = "04108";
  const BROOCH = "08034";
  const secrecy = (face: "A" | "B", code: string): number => {
    const tab = showing(table(EFFECTS, { heroes: [{ code: OSBERA, seat: 0 }], hand: [{ code: THICKET, seat: 0 }, { code: RUNES, seat: 0 }], attached: [{ code: BROOCH, host: OSBERA }], engaged: [{ code: FOE, seat: 0 }] }, 0), face);
    return grantedSecrecy(tab.state, idsOf(tab, code), 0, tab.ctx);
  };

  it("305145:B:1 Osbera: on her back the Tactics event gets Secrecy 1 and the Lore event does not", () => {
    expect(secrecy("B", THICKET)).toBe(1);
    expect(secrecy("B", RUNES)).toBe(0);
  });

  it("305145:B:1 Osbera: on her front the Lore event gets Secrecy 1 and the Tactics event does not", () => {
    expect(secrecy("A", RUNES)).toBe(1);
    expect(secrecy("A", THICKET)).toBe(0);
  });
});

describe("Osbera (305145:B:1): the side she enters play on", () => {
  // Fortune or Fate puts her into play from the discard pile while an enemy is engaged with her controller: her controller chooses the side.
  const entering = (engaged: boolean) => {
    const base = table(EFFECTS, { heroes: [{ code: MYSTIC, seat: 0 }], hand: [{ code: FORTUNE, seat: 0 }], engaged: engaged ? [{ code: FOE, seat: 0 }] : [] });
    const { tab, ids } = discarded(base, [[OSBERA, 0]]);
    return { tab, osbera: ids[0] ?? "", run: play(begin(tab.state), tab, idsOf(tab, FORTUNE)) };
  };

  it("305145:B:1 Osbera: her controller is asked for the side, and she starts and stays on the back with an enemy engaged", () => {
    const { tab, osbera, run } = entering(true);
    expect(run.state.window?.kind).toBe("choose");
    expect(choices(run.state, tab).sort()).toEqual(["back", "front"]);
    const chosen = passAll(chooseIfAsked(run, tab, "back"), tab.ctx);
    expect(chosen.state.cards[osbera]?.zone).toBe("heroes");
    expect(faceOf(chosen, tab, osbera)).toBe("B");
  });

  it("305145:B:1 Osbera: she starts on the front when her controller chooses it", () => {
    const { tab, osbera, run } = entering(true);
    expect(["A", "up"]).toContain(faceOf(passAll(chooseIfAsked(run, tab, "front"), tab.ctx), tab, osbera));
  });

  it("305145:B:1 Osbera: on the back with no enemy engaged she flips to the front at once", () => {
    const { tab, osbera, run } = entering(false);
    expect(["A", "up"]).toContain(faceOf(passAll(chooseIfAsked(run, tab, "back"), tab.ctx), tab, osbera));
  });

  // Fortune or Fate (01054) of the other player puts her into play under her owner's control: the owner, not the player of the event, names her side (alep.faq-305145).
  it("305145:B:1 Osbera: another player's Fortune or Fate asks her controller for the side", () => {
    const base = table(EFFECTS, { seats: 2, heroes: [{ code: MYSTIC, seat: 0 }, { code: MYSTIC, seat: 1 }], hand: [{ code: FORTUNE, seat: 1 }], engaged: [{ code: FOE, seat: 0 }] });
    const { tab, ids } = discarded(base, [[OSBERA, 0]]);
    const payer = tab.ids[MYSTIC]?.[1] ?? "";
    // The first player passes the action window, and the turn goes to the second player.
    const turn = sendUnledgered(begin(tab.state), { type: "Pass" }, tab.ctx);
    expect(turn.state.activeSeat).toBe(1);
    const played = sendUnledgered(turn, { type: "PlayCard", cardId: idsOf(tab, FORTUNE), payments: [{ heroId: payer, amount: 5 }] }, tab.ctx);
    // The only hero in the discard piles is picked with no question; the side is the next question.
    const run = played.state.window?.kind === "choose" && choices(played.state, tab).includes(ids[0] ?? "") ? chooseIfAsked(played, tab, ids[0] ?? "") : played;
    expect(run.state.window).toMatchObject({ kind: "choose", seat: 0 });
    expect(choices(run.state, tab).sort()).toEqual(["back", "front"]);
  });
});
