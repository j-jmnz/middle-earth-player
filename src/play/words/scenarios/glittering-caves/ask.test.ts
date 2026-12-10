// Rules: alep.caves-map-setup, alep.caves-movement, rr.first-player (data/rules/entries.json); ledger lines 304142:A:1, 304142:B:1, 304115:A:1, 304127:A:1, 304137:A:2.
// The words of the questions The Glittering Caves' engine asks itself, read from layouts of the caves: each says its player, its number and what each row holds.
import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout, type Layout } from "../../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../../rules/core/state.ts";
import { cavesAsk, placeOf, tokensOn } from "./ask.ts";

const at = (layout: Layout = {}) => tableFromLayout("the-glittering-caves", { stage: "304142", caves: {}, ...layout } as Layout);
type Table = ReturnType<typeof at>;
const namesOf = (t: Table, state: ScenarioState) => ({ card: (id: string) => t.cards.get(state.cards[id]?.code ?? "")?.name ?? id, code: (code: string) => t.cards.get(code)?.name ?? code });
const ask = (t: Table, instruction: unknown, options: readonly string[], source: string | null = null) => cavesAsk(instruction as never, options, t.state, t.ctx, namesOf(t, t.state) as never, source);
const idsOf = (t: Table, ...codes: string[]) => codes.map((code) => idOf(t.state, code));

describe("the Setup swap (304142:A:1)", () => {
  it("says the player, the swaps made and the place of both caves in each row, and a row to pass", () => {
    const t = at({ seats: 2, caves: { at: ["304130", "304130"] } });
    const [fork, dead] = idsOf(t, "304130", "304131");
    const words = ask(t, { verb: "SetUpCavesMap" }, [`swap:${dead}:${fork}`, "pass"]);
    expect(words?.prompt).toBe("Player 1: choose two caves next to each other to swap, or pass. Every cave must join the top left cave by paths, or each player raises their threat by 1 and the caves are dealt again. 6 swaps left.");
    // The count is said once, Pass heads the list and its button says Pass.
    expect(words?.prompt.match(/swaps? left/g)).toHaveLength(1);
    expect(words?.first).toBe("pass");
    expect(words?.rows?.pass?.confirm).toBe("Pass");
    expect(words?.rows?.[`swap:${dead}:${fork}`]?.confirm).toBeUndefined();
    expect(words?.rows?.[`swap:${dead}:${fork}`]).toEqual({ label: "Swap Fork and Dead End", detail: "Fork (row 1, column 1) and Dead End (row 1, column 2) trade places." });
    expect(words?.rows?.pass?.label).toBe("Pass: keep the caves as they are");
  });
});

describe("a token's move (304138:A:2, 304142:B:2)", () => {
  it("names the cave moved from, how far the move goes, and what each cave holds", () => {
    const t = at({ caves: { at: ["304138"], helm: "304130", progress: { "304139": 3 } } });
    const [secret, fork, hall] = idsOf(t, "304138", "304130", "304139");
    const words = ask(t, { verb: "MovePlayerToken", to: "within2" }, [fork, hall]);
    expect(words?.prompt).toBe("Choose a cave up to 2 caves away from Secret Passage to move your token to.");
    expect(words?.title).toBe("Move your token");
    expect(words?.rows?.[fork]).toEqual({ label: "Fork, row 1, column 1", detail: "2 steps from Secret Passage. Arrive: discard encounter cards until an enemy, then engage it. Holds Helm." });
    expect(words?.rows?.[hall]?.detail).toBe("1 step from Secret Passage. While there: engaged enemies are dealt an extra shadow card. Holds 3 progress.");
    // A connected move names what the move brings, not the path every row shares.
    expect(ask(t, { verb: "MovePlayerToken", to: "connected" }, [fork])?.rows?.[fork]?.detail).toBe("Arrive: discard encounter cards until an enemy, then engage it. Holds Helm.");
    expect(secret).toBeDefined();
  });
});

describe("a move that raises the threat (304135:A:1)", () => {
  it("names each cave's arrival line, and arms the confirm on the cave whose raise takes the player to 50", () => {
    const t = at({ threat: [48, 28], caves: { at: ["304138"] } });
    const [cross, locked, tunnel] = idsOf(t, "304135", "304137", "304132");
    const words = ask(t, { verb: "MovePlayerToken", to: "connected" }, [cross, locked, tunnel]);
    expect(words?.rows?.[cross]?.detail).toBe("Arrive: raise your threat by 3.");
    expect(words?.rows?.[locked]?.detail).toBe("Arrive: exhaust 2 characters.");
    expect(words?.rows?.[tunnel]?.detail).toBe("Arrive: discard characters until you control 6 or fewer.");
    expect(words?.cautions).toEqual({ [cross]: "Tap again: this takes your threat to 50 and eliminates you. If you are the last player, the game is lost" });
    const safe = at({ threat: [46, 28], caves: { at: ["304138"] } });
    expect(ask(safe, { verb: "MovePlayerToken", to: "connected" }, [idOf(safe.state, "304135")])?.cautions).toBeUndefined();
  });

  it("tells the whole line of 304136, the removal from the game too", () => {
    const t = at({ caves: { at: ["304138"] } });
    const dark = idOf(t.state, "304136");
    expect(ask(t, { verb: "MovePlayerToken", to: "connected" }, [dark])?.rows?.[dark]?.detail).toContain("and are removed from the game when they leave play");
  });

  it("calls a cave with a damage token damaged, never searched", () => {
    const t = at({ caves: { at: ["304138"], damage: ["304130"] } });
    const fork = idOf(t.state, "304130");
    expect(ask(t, { verb: "MovePlayerToken", to: "adjacent" }, [fork])?.rows?.[fork]?.detail).toContain("Damaged.");
    expect(ask(t, { verb: "MovePlayerToken", to: "adjacent" }, [fork])?.rows?.[fork]?.detail).not.toMatch(/search/);
  });
});

describe("progress on caves (304115:A:1, 304142:B:1, 304143:B:1)", () => {
  it("Wonders of Aglarond asks for a cave with no player token for 4 progress, the stage splits one point at a time", () => {
    const t = at({ caves: { at: ["304130"] } });
    const [dead] = idsOf(t, "304131");
    expect(ask(t, { verb: "PlaceProgressOnCave", amount: 4 }, [dead])?.prompt).toBe("Choose a cave that holds no player token to place 4 progress tokens on. Helm's token does not count.");
    expect(ask(t, { verb: "DistributeCaveProgress", amount: 3 }, [dead])?.prompt).toBe("Search the Caves places no progress on itself: 3 progress tokens are left to place on a cave that holds a player token, one at a time. Choose the cave that takes 1.");
    expect(ask(t, { verb: "DistributeCaveProgress", amount: 1, any: true }, [dead])?.prompt).toContain("1 progress token is left to place on any cave");
  });
});

describe("the players Helm picks among (304116:A:2, 304127:A:1)", () => {
  it("says the tie on the highest threat and names each player with their threat", () => {
    const t = at({ seats: 2, caves: { at: ["304130", "304130"], helm: "304130" } });
    const words = ask(t, { verb: "HelmAttacks", code: "304127" }, ["seat:0", "seat:1"]);
    expect(words?.prompt).toContain("tied at 28");
    expect(words?.labels).toEqual({ "seat:0": "Player 1, threat 28", "seat:1": "Player 2, threat 28" });
    expect(ask(t, { verb: "MoveHelm", to: "nextPlayer" }, ["seat:0", "seat:1"])?.prompt).toContain("the next player after that player");
  });

  it("words Helm's own move as his, with each cave's distance from the nearest player", () => {
    const t = at({ seats: 2, caves: { at: ["304130", "304141"], helm: "304134" } });
    const [hall, dead] = idsOf(t, "304139", "304131");
    const words = ask(t, { verb: "MoveHelm", to: "nearest" }, [hall, dead]);
    expect(words).toMatchObject({ verb: "Move Helm", title: "Move Helm", prompt: "Helm Hammerhand moves 1 cave toward the nearest player. Caves tie: choose his cave." });
    expect(words?.rows?.[hall]).toEqual({ label: "Helm to Guarded Hall, row 3, column 2", detail: "2 steps from Player 2." });
    expect(words?.rows?.[dead]?.label).toBe("Helm to Dead End, row 1, column 2");
    expect(words?.rows?.[dead]?.detail).toBe("1 step from Player 1.");
  });
});

describe("the cards a cave takes (304132:A:1, 304137:A:2, 304138:A:1)", () => {
  it("Locked Door names a type and then a sphere, with a row for each", () => {
    const t = at({});
    const first = ask(t, { verb: "NameAndDiscardMatch" }, ["ally", "attachment", "event"], idOf(t.state, "304137"));
    expect(first?.labels).toEqual({ ally: "Ally", attachment: "Attachment", event: "Event" });
    expect(first?.prompt).toContain("Locked Door: name a card type.");
    const second = ask(t, { verb: "NameAndDiscardMatch", type: "event" }, ["leadership", "neutral"], idOf(t.state, "304137"));
    expect(second?.prompt).toContain("you named event. Name a sphere.");
    expect(second?.labels).toEqual({ leadership: "Leadership", neutral: "Neutral" });
  });

  it("Tunnel's discard counts the characters over 6, Secret Passage reveals a treachery from the discard pile", () => {
    const t = at({});
    expect(ask(t, { verb: "DiscardCharactersUntil", max: 6 }, [], idOf(t.state, "304132"))?.prompt).toContain("Tunnel: choose a character you control to discard. 1 more character must go before you control 6 or fewer.");
    expect(ask(t, { verb: "RevealChosenTreachery" }, [], idOf(t.state, "304138"))?.prompt).toContain("Secret Passage: choose a treachery card in the encounter discard pile to reveal");
  });
});

describe("where a cave lies and who stands on it", () => {
  it("tells the row and column from 1, and names the tokens", () => {
    const t = at({ seats: 2, caves: { at: ["304130", "304141"], helm: "304141" } });
    const [fork, last] = idsOf(t, "304130", "304141");
    expect(placeOf(t.state, fork)).toBe("row 1, column 1");
    expect(placeOf(t.state, last)).toBe("row 3, column 4");
    expect(tokensOn(t.state, fork)).toBe("Player 1's token");
    expect(tokensOn(t.state, last)).toBe("Player 2's token and Helm");
  });

  it("words nothing for a verb that is not a cave verb", () => {
    const t = at({});
    expect(ask(t, { verb: "Exhaust" }, [])).toBeNull();
  });
});
