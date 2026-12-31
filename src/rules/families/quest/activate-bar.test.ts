// Rules: rr.cannot, rr.the-word-choose, rr.triggered-ability, rr.travel, dwd.caradhras (data/rules/entries.json); ledger lines 310103:A:1, 309073:B:1, 131013:A:2, 02121:A:1, 19034:A:1, 145007:A:2, 02009:A:1, 04015:A:2, 02043:A:2.
// A location that cannot become the active location is no target of an ability that would make it so: the ability is not offered for it and its cost is not paid.
import { describe, expect, it } from "vitest";

import { idOf, legalIntents, opened, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { EngineStep, PlayerIntent } from "../../core/intents.ts";
import { makeActiveBarred, travelBlocked } from "../../interpret/restrictions.ts";
import { startReveal } from "../../windows/frames.ts";
import { settle } from "../../engine/machine.ts";

const SANDBANK = "310103"; // "Sandbank cannot become the active location."
const ACTIVE = "310096";
const OPEN = "01099"; // A location with no bar.
const CARADHRAS = "04015"; // "Players cannot travel to Caradhras except by quest card effects."
const TRAP = "309073"; // Caught in the Trap: only Girdley Island can become active.
const MAP = "131013";
const TRAVELLER = "02121";
const SOUTH = "19034";
const GHAN = "145007";
const PATH = "02009";
const KEY = "132016";
const HIDDEN = "19007";
const SPIRIT = { code: "01007", resources: 6 }; // Éowyn pays for the Spirit cards.
const LORE = { code: "01012", resources: 6 }; // Beravor pays for Strider's Path.

const table = (scenario: string, code: string, staging: readonly string[], more: Partial<Layout> = {}) => {
  const made = tableFromLayout(scenario, { phase: "Travel", staging: [...staging], active: ACTIVE, heroes: [SPIRIT, LORE], ...more }, { extra: [code, SPIRIT.code, LORE.code, ...staging, ...(more.deck ?? []), ...(more.attached ?? []).map((one) => one.code)], round: 1 });
  return { ...made, state: opened(made).state };
};

/** The intents that use the card; in the travel phase, those of the action window that follows declining to travel. */
const offers = (made: ReturnType<typeof table>, code: string) => {
  const state = made.state.window?.kind === "travel" ? send(opened(made), { type: "DeclineTravel" }, made.ctx).state : made.state;
  return legalIntents(state, made.ctx).filter((intent) => "cardId" in intent && intent.cardId === idOf(state, code));
};

const CASES: readonly { name: string; code: string; more: (on: string) => Partial<Layout> }[] = [
  { name: "Thrór's Map", code: MAP, more: () => ({ attached: [{ code: MAP, to: "dh1" }] }) },
  { name: "South Away!", code: SOUTH, more: (on) => ({ hand: [SOUTH], attached: [{ code: KEY, to: on }] }) },
  // Ghân's action is offered in the travel phase with no active location.
  { name: "Ghân-buri-Ghân", code: GHAN, more: () => ({ play: [GHAN], active: undefined }) },
];

describe("a location that cannot become the active location is no target (rr.cannot, rr.the-word-choose)", () => {
  for (const { name, code, more } of CASES) {
    it(`${name}: not offered with only Sandbank in the staging area, offered with another location`, () => {
      expect(offers(table("the-brandywine-pursuit", code, [SANDBANK], more(SANDBANK)), code)).toEqual([]);
      expect(offers(table("the-brandywine-pursuit", code, [OPEN, SANDBANK], more(OPEN)), code)).not.toEqual([]);
    });
  }

  // Only a quest card's effect makes Caradhras active (dwd.caradhras); Snowdrifts doing so is 04012:B:2 in the Redhorn Gate's specs.
  for (const { name, code, more } of CASES) {
    it(`${name}: not offered with only Caradhras in the staging area, offered with another location`, () => {
      const at = (on: string) => ({ active: "04019", ...more(on) });
      expect(offers(table("the-redhorn-gate", code, [CARADHRAS], at(CARADHRAS)), code)).toEqual([]);
      expect(offers(table("the-redhorn-gate", code, [OPEN, CARADHRAS], at(OPEN)), code)).not.toEqual([]);
    });
  }

  it("Thrór's Map: not offered in the third stage of Fangs in the Dark, where only Girdley Island can become active", () => {
    expect(offers(table("fangs-in-the-dark", MAP, ["309064"], { attached: [{ code: MAP, to: "dh1" }], stage: TRAP, active: "309062" }), MAP)).toEqual([]);
  });

  for (const { scenario, barred, title, more } of [
    { scenario: "the-brandywine-pursuit", barred: SANDBANK, title: "Sandbank", more: {} },
    { scenario: "the-redhorn-gate", barred: CARADHRAS, title: "Caradhras", more: { active: "04019" } },
  ]) {
    it(`West Road Traveller: no Response with only ${title} in the staging area, and ${title} is not offered beside another location`, () => {
      const play = (staging: readonly string[]) => {
        const made = table(scenario, TRAVELLER, staging, { phase: "Planning", hand: [TRAVELLER], ...more });
        const card = idOf(made.state, TRAVELLER);
        const payments = [{ heroId: idOf(made.state, SPIRIT.code), amount: Number(made.cards.get(TRAVELLER)!.cost) }];
        let played = send(opened(made), { type: "PlayCard", cardId: card, payments }, made.ctx);
        while (played.state.window?.kind === "choose") played = send(played, { type: "Choose", optionId: played.state.window.options[0]! }, made.ctx);
        return { made, played, trigger: legalIntents(played.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === card) };
      };
      expect(play([barred]).trigger).toBeUndefined();
      const both = play([OPEN, "01095", barred]);
      const asked = send(both.played, both.trigger as PlayerIntent, both.made.ctx).state;
      const options = asked.window?.kind === "choose" ? asked.window.options : [];
      expect(options).toContain(idOf(asked, OPEN));
      expect(options).not.toContain(idOf(asked, barred));
    });
  }

  it("Strider's Path: not offered for a revealed Sandbank, offered for another revealed location", () => {
    const reveal = (code: string) => {
      const made = table("the-brandywine-pursuit", PATH, [], { phase: "Quest", hand: [PATH], deck: [code] });
      const steps: EngineStep[] = [];
      const state = settle(startReveal({ ...made.state, window: null }, 0, made.ctx, steps), made.ctx, steps);
      expect(state.cards[idOf(state, code)]?.zone).toBe("staging");
      return legalIntents(state, made.ctx).filter((intent) => "cardId" in intent && intent.cardId === idOf(state, PATH));
    };
    expect(reveal(SANDBANK)).toEqual([]);
    expect(reveal(OPEN)).not.toEqual([]);
  });

  it("The Hidden Way: does not find Caradhras in the encounter deck, and finds another location beside it (dwd.caradhras names no zone)", () => {
    const after = (deck: readonly string[]) => {
      const made = table("the-redhorn-gate", HIDDEN, [], { phase: "Planning", active: undefined, deck: [...deck], hand: [HIDDEN] });
      const asked = send(opened(made), { type: "Pass" }, made.ctx);
      const trigger = legalIntents(asked.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === idOf(asked.state, HIDDEN))!;
      const payments = [{ heroId: idOf(asked.state, LORE.code), amount: Number(made.cards.get(HIDDEN)!.cost) }];
      return send(asked, { ...trigger, payments } as PlayerIntent, made.ctx).state;
    };
    const alone = after([CARADHRAS]);
    expect(alone.activeLocation).toBeNull();
    expect(alone.cards[idOf(alone, CARADHRAS)]?.zone).toBe("encounterDeck");
    expect(alone.modifiers.filter((modifier) => modifier.stat === "revealFewer")).toEqual([]);
    const beside = after([CARADHRAS, "04019"]);
    expect(beside.activeLocation).toBe(idOf(beside, "04019"));
  });

  for (const { scenario, location, quest, encounter } of [
    { scenario: "the-redhorn-gate", location: CARADHRAS, quest: "04012", encounter: "04025" },
    { scenario: "conflict-at-the-carrock", location: "02043", quest: "02035", encounter: "02042" },
  ]) {
    it(`${location}: an encounter card's effect cannot make it active, a quest card's can`, () => {
      const made = tableFromLayout(scenario, { stage: quest, staging: [location, encounter] });
      const id = idOf(made.state, location);
      expect(makeActiveBarred(made.state, made.ctx, idOf(made.state, encounter), id)).toBe(true);
      expect(makeActiveBarred(made.state, made.ctx, idOf(made.state, quest), id)).toBe(false);
    });
  }

  it("West Road Traveller: may make Rhosgobel active on stage 1, where the players cannot travel to it (02065:A:3 is a Travel line, and a switch is not traveling)", () => {
    const made = table("a-journey-to-rhosgobel", TRAVELLER, ["02065"], { phase: "Planning", hand: [TRAVELLER], active: "02066" });
    const card = idOf(made.state, TRAVELLER);
    const rhosgobel = idOf(made.state, "02065");
    expect(travelBlocked(made.state, made.ctx, rhosgobel)).toBe(true);
    const payments = [{ heroId: idOf(made.state, SPIRIT.code), amount: Number(made.cards.get(TRAVELLER)!.cost) }];
    const played = send(opened(made), { type: "PlayCard", cardId: card, payments }, made.ctx);
    const trigger = legalIntents(played.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === card) as PlayerIntent;
    expect(send(played, trigger, made.ctx).state.activeLocation).toBe(rhosgobel);
  });

  it("The Hidden Way: in the third stage of Fangs in the Dark it finds no location to make active and reveals no card fewer", () => {
    const made = table("fangs-in-the-dark", HIDDEN, [], { phase: "Planning", stage: TRAP, active: "309062", deck: ["309064"], hand: [HIDDEN] });
    const asked = send(opened(made), { type: "Pass" }, made.ctx);
    const trigger = legalIntents(asked.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === idOf(asked.state, HIDDEN))!;
    const payments = [{ heroId: idOf(asked.state, LORE.code), amount: Number(made.cards.get(HIDDEN)!.cost) }];
    const done = send(asked, { ...trigger, payments } as PlayerIntent, made.ctx).state;
    expect(done.cards[idOf(done, "309064")]?.zone).toBe("encounterDeck");
    expect(done.modifiers.filter((modifier) => modifier.stat === "revealFewer")).toEqual([]);
  });
});
