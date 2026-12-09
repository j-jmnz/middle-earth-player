// Rules: rr.forced, rr.first-player, rr.effects, rr.damage, rr.shadow-effects (data/rules/entries.json); ledger lines 306194:A:2, 306197:A:1, 306197:A:2, 306200:A:2, 306203:A:1, 306204:A:1, 306206:A:1, 306209:B:2 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Table).
// The sheets of Blood in the Isen's choices as the table opens them: Grimrede's tax (the first player decides for the group), Coordinated Assault's kinds, Heavy Losses' discards and damage, the either-or of Dunland Axe-hand and its shadow, the order of Forced effects under Chaos and Confusion.
import { describe, expect, it } from "vitest";

import { fightEnemy, legalIntents, revealFromTop, send, start, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { EFFECTS } from "../../effects/index.ts";
import type { PlayerIntent } from "../../rules/engine/reduce.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { ledgerLine } from "../cards/ledger.ts";
import { ASKS } from "../words/asks/blood-in-the-isen.ts";

import { sheetFor } from "./sheets.ts";
import { trayTiles } from "./tray-logic.ts";

const ISEN = "blood-in-the-isen";
type Made = ReturnType<typeof tableFromLayout>;
const names = (made: Made) => ({ card: (id: string) => made.ctx.cards.get(made.state.cards[id]?.code ?? "")?.name ?? id, line: ledgerLine, code: (code: string) => made.ctx.cards.get(code)?.name ?? code });
const table = (layout: Layout): Made => {
  const made = tableFromLayout(ISEN, layout, { effects: EFFECTS });
  return { ...made, state: syncConstants(made.state, made.ctx) };
};

// The sheet the open choice shows for `state`, with its rows.
function sheetOf(state: ScenarioState, made: Made) {
  const lookup = { ...made, state };
  const sheet = sheetFor(state, made.ctx, legalIntents(state, made.ctx), names(lookup));
  if (sheet?.kind !== "pick") throw new Error(`no pick sheet: ${JSON.stringify(state.window)}`);
  return { sheet, rows: trayTiles(sheet) };
}

// Passes the windows that ask nothing until a choice opens.
function untilChoice(made: Made) {
  let run = start(made.state);
  for (let guard = 0; guard < 80 && run.state.window?.kind !== "choose"; guard += 1) {
    const next = legalIntents(run.state, made.ctx).find((intent) => ["Pass", "DeclineAttack", "DeclineEngage", "DeclineTravel"].includes(intent.type));
    if (!next) break;
    run = send(run, next as PlayerIntent, made.ctx);
  }
  return run;
}

const PLANNING = { stage: "306207", side: "A", phase: "Planning" } as const satisfies Layout;

describe("Grimrede's tax (306194:A:2)", () => {
  const made = table({ ...PLANNING, seats: 2, staging: ["306193", "306194"] });
  const { state } = untilChoice(made);

  it("asks the first player for the group, and each row says what each player pays and what is placed", () => {
    const { sheet, rows } = sheetOf(state, made);
    expect(sheet.note?.startsWith("Player 1: End of the planning phase. Grimrede's tax: the first player decides for every player.")).toBe(true);
    expect(sheet.note).toContain("Each player deals 1 damage to an undamaged character they control, or 1 token is not placed.");
    // The sheet says who decides once, and the phase and the tax in its title.
    expect(sheet.note).not.toContain("Player 1 chooses.");
    expect(sheet.title).toBe("The tax");
    expect(rows.map((row) => row.label)).toEqual(["Deal 1 damage each: 3 tokens", "No damage: 2 tokens"]);
    for (const row of rows) expect(row.label.length, row.label).toBeLessThanOrEqual(30);
  });

  it("asks at the cap too, with both rows naming the same tokens that stay (Narrow Crossing at 8 of 10 under West Bank)", () => {
    const capped = table({ ...PLANNING, staging: [{ code: "306193", resources: 8 }, "306195", "306194"] });
    const { sheet, rows } = sheetOf(untilChoice(capped).state, capped);
    expect(rows.map((row) => row.label)).toEqual(["Deal 1 damage each: 2 tokens", "No damage: 2 tokens"]);
    expect(sheet.note).toContain("The cap leaves the same tokens either way.");
    for (const row of rows) expect(row.label.length, row.label).toBeLessThanOrEqual(30);
  });

  it("says in the note the threat every player raises at the check with the tokens each answer leaves", () => {
    const loaded = table({ ...PLANNING, seats: 2, staging: [{ code: "306193", resources: 4 }, "306194"], play: ["ally", "ally", "ally", "ally", "ally", "ally", "ally", "ally"] });
    const note = sheetOf(untilChoice(loaded).state, loaded).sheet.note ?? "";
    const paid = /The check after it: with 3 tokens placed, threat P1 \+(\d+), P2 (?:\+\d+|0); with 2 tokens placed, threat P1 \+(\d+), P2 /.exec(note);
    expect(paid, note).not.toBeNull();
    expect(Number(paid?.[2]) - Number(paid?.[1]), "one token fewer raises the threat by 1 more").toBe(1);
    const solo = table({ ...PLANNING, staging: [{ code: "306193", resources: 12 }, "306194"] });
    expect(sheetOf(untilChoice(solo).state, solo).sheet.note).toContain("with 3 tokens placed, threat 0; with 2 tokens placed, threat 0.");
  });

  it("asks each player for the undamaged character that pays, in the tax's words", () => {
    const paid = send({ state, steps: [] }, { type: "Choose", optionId: "pay" }, made.ctx);
    const { sheet, rows } = sheetOf(paid.state, made);
    // The title names the player already, so the prompt does not, and it fits the two lines the sheet shows on a phone.
    expect(sheet.note?.startsWith("Grimrede's tax: 1 damage to an undamaged character.")).toBe(true);
    expect(sheet.note?.split(" ")[0]).toBe("Grimrede's");
    expect(sheet.verb).toBe("Pay");
    expect(rows.length).toBeGreaterThan(0);
  });
});

describe("the order of Forced effects under Chaos and Confusion (306206:A:1)", () => {
  it("counts the effects, says the one repeat and marks each row that may carry it", () => {
    const made = table({ stage: "306207", side: "A", phase: "Encounter", heroResources: 3, staging: ["306199", "300038", "306206"] });
    const { state } = untilChoice(made);
    const { sheet, rows } = sheetOf(state, made);
    expect(sheet.title).toBe("Order the Forced effects");
    expect(sheet.note).toContain("2 Forced effects trigger when an enemy engages a player.");
    expect(rows.map((row) => row.label).sort()).toEqual(["A History of Strife", "Spurned Hillman"]);
  });

  it("when every row may carry the repeat, says it once in the note and marks no row", () => {
    const made = table({ stage: "306207", side: "A", phase: "Encounter", heroResources: 3, staging: ["306199", "300038", "306206"] });
    const { sheet, rows } = sheetOf(untilChoice(made).state, made);
    expect(sheet.note).toContain("Chaos and Confusion: the effect you put first resolves twice.");
    expect(sheet.note).not.toContain("marked below");
    for (const row of rows) expect(row.detail ?? "", row.label).not.toContain("resolves twice");
  });
});

describe("Coordinated Assault's kinds (306203:A:1)", () => {
  const made = table({ stage: "306207", side: "A", play: ["ally", { code: "attachment", seat: 0 }], hand: ["event", "event"], heroResources: 2 });
  const { state } = revealFromTop(made.state, made.ctx, "306203", []);

  it("asks one kind at a time with the count, and each row says what it discards", () => {
    const { sheet, rows } = sheetOf(state, made);
    expect(sheet.note?.startsWith("Coordinated Assault: choose a kind of thing you control to discard, 1 of 3.")).toBe(true);
    expect(sheet.note).toContain("The kinds must differ. All 3 are discarded together.");
    expect(rows.map((row) => row.label)).toEqual(expect.arrayContaining(["Discard 1 resource from one of your heroes", "Discard 1 ally you control", "Discard 1 random card from your hand"]));
  });
});

describe("Heavy Losses (306204:A:1)", () => {
  const made = table({ stage: "306207", side: "A", play: ["ally"] });
  const { state } = revealFromTop(made.state, made.ctx, "306204", []);

  it("asks for each discard or a stop, then which character goes, and the damage when no threat was raised", () => {
    const first = sheetOf(state, made);
    expect(first.sheet.note?.startsWith("Heavy Losses: discard a character you control, or stop.")).toBe(true);
    expect(first.rows.map((row) => row.label)).toEqual(["Stop: discard no more characters", "Discard a character you control"]);
    const discarding = send({ state, steps: [] }, { type: "Choose", optionId: "discard" }, made.ctx);
    const which = sheetOf(discarding.state, made);
    expect(which.sheet.verb).toBe("Discard");
    expect(which.sheet.note?.startsWith("Heavy Losses: choose a character you control to discard.")).toBe(true);
    const stopped = send({ state, steps: [] }, { type: "Choose", optionId: "stop" }, made.ctx);
    const hit = sheetOf(stopped.state, made);
    expect(hit.sheet.verb).toBe("Assign");
    expect(hit.sheet.note?.startsWith("Heavy Losses: you raised no threat. Choose a character you control to take 1 damage.")).toBe(true);
  });

  it("warns on the row of the player's last hero that discarding it eliminates the player", () => {
    const alone = table({ stage: "306207", side: "A", play: ["ally"] });
    const heroes = Object.values(alone.state.cards).filter((card) => card.zone === "heroes");
    const last = heroes[0]?.id ?? "";
    // The other stand-in heroes leave play, so the first is the last hero.
    const gone = { ...alone.state, cards: Object.fromEntries(Object.entries(alone.state.cards).map(([id, card]) => [id, card.zone === "heroes" && id !== last ? { ...card, zone: "discard" as const } : card])) };
    const reveal = revealFromTop(gone, alone.ctx, "306204", []);
    const discarding = send({ state: reveal.state, steps: [] }, { type: "Choose", optionId: "discard" }, alone.ctx);
    const { sheet } = sheetOf(discarding.state, alone);
    const cautioned = sheet.options.filter((option) => "caution" in option && option.caution != null);
    expect(cautioned).toHaveLength(1);
    expect(JSON.stringify(cautioned)).toContain("is discarded and you are eliminated");
    expect(JSON.stringify(cautioned)).toContain(last);
  });
});

describe("Dunland Axe-hand (306197:A:1, 306197:A:2)", () => {
  it("lets the engaged player remove a token or deal 2 damage, in the card's words", () => {
    const made = table({ stage: "306207", side: "A", phase: "Encounter", seats: 2, staging: [{ code: "306193", resources: 3 }, "306197"] });
    const { state } = untilChoice(made);
    const { sheet, rows } = sheetOf(state, made);
    expect(sheet.note).toMatch(/^Player \d: Dunland Axe-hand engaged you\. Choose: remove 1 resource token from the Fords objective, or deal 2 damage among characters you control\./);
    expect(rows.map((row) => row.label)).toEqual(["Remove 1 token from the Fords", "Deal 2 damage among your characters"]);
  });

  it("says in the remove row that the token goes to Ealdwulf while he is in play", () => {
    const made = table({ stage: "306209", side: "B", phase: "Encounter", staging: [{ code: "306193", resources: 3, upgraded: true }, "306192", "306197"] });
    const { state } = untilChoice(made);
    const { rows } = sheetOf(state, made);
    expect(rows.find((row) => row.id === "remove")?.detail).toBe("The token goes to Ealdwulf instead, and he gets 2 more hit points.");
  });

  it("offers the shadow's discard of 0 to 3 cards with what each leaves of the +3 Attack", () => {
    let built: Made | null = null;
    let seen: ReturnType<typeof sheetOf> | null = null;
    fightEnemy(
      (layout: Layout) => {
        built = table(layout);
        return built;
      },
      "306197",
      "306194",
      { stage: "306207", side: "A", hand: ["filler", "filler", "filler"] },
      {
        pick: (state) => {
          if (state.window?.kind !== "choose") return "";
          if (state.window.options.includes("keep") && seen === null && built) seen = sheetOf(state, built);
          return state.window.options.includes("keep") ? "keep" : (state.window.options[0] ?? "");
        },
      },
    );
    expect(seen).not.toBeNull();
    const { sheet, rows } = seen as unknown as ReturnType<typeof sheetOf>;
    expect(sheet.note?.startsWith("Shadow of Dunland Axe-hand: the attacking enemy gets +3 Attack. Discard 0 to 3 cards from your hand to reduce it by 1 for each.")).toBe(true);
    expect(rows.map((row) => row.label)).toEqual(["Keep your hand: +3 Attack", "Discard 1 card: +2 Attack instead of +3", "Discard 2 cards: +1 Attack instead of +3", "Discard 3 cards: no extra Attack"]);
  });
});

describe("the searches of Blood in the Isen (306207:A:1, 306209:A:1)", () => {
  it("say the asks note alone, without the whole printed paragraph behind it", () => {
    for (const key of ["306207:setup:1 @0.0 SearchMove", "306209:whenRevealed:1 @2.0 SearchMove"]) expect(ASKS[key]?.bare, key).toBe(true);
  });
});
