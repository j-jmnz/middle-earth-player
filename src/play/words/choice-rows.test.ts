// Rules: rr.the-word-choose (data/rules/entries.json). The rows of one choice read apart: each row names the cards its branch picks from, holds or
// plays, so two branches never show the same words on the choice sheet (issue #554). The words describe the effect record; the reducer decides.
import { beforeAll, describe, expect, it } from "vitest";

import type { Instruction } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { loadMirkwoodWorld, mirkwoodTable, type MirkwoodWorld } from "../../../test/scenarios/passage-through-mirkwood/scene.ts";
import { walk } from "../../../test/harness/record-walk.ts";

import { branchWords, type ChoiceNames } from "./choice.ts";
import { instructionWords } from "./instruction.ts";

let world: MirkwoodWorld;

beforeAll(async () => {
  world = await loadMirkwoodWorld();
});

const names: ChoiceNames = { card: (id) => id, code: (code) => world.cards.get(code)?.name ?? code };

describe("the branches of a choice that pick from different cards", () => {
  const branchesOf = (id: string): string[] => {
    const effect = EFFECTS.find((entry) => entry.id === id);
    const made = mirkwoodTable(world);
    const words: string[] = [];
    walk(effect?.instructions ?? [], (instruction) => {
      if (instruction.verb === "Choose") for (const option of instruction.options) words.push(branchWords(instruction, option.id, made.state, names, null));
    });
    return words;
  };

  it("Arwen Undómiel's Noldor and Aragorn branches (10140:A:1)", () => {
    expect(branchesOf("10140:action:1")).toEqual(["Choose a Noldor hero, then add 1 resource to its pool", "Choose Aragorn, then add 1 resource to its pool"]);
  });

  it("the enemy in the staging area and the enemy engaged with another player (07006:A:1)", () => {
    expect(branchesOf("07006:action:1")).toEqual(["Choose an enemy in the staging area, then engage that enemy", "Choose an enemy engaged with another player, then engage that enemy"]);
  });

  it("Elrond's Counsel's four characters (04059:A:1) and Fulfil Your Oath's Oathbreakers from the hand or the deck (309049:A:1)", () => {
    expect(new Set(branchesOf("04059:action:1")).size).toBe(4);
    expect(branchesOf("309049:response:1").slice(0, 2)).toEqual(["Choose an Oathbreaker ally from your hand, then put it into play", "Choose an Oathbreaker ally from your deck, then put it into play"]);
  });

  it("says whose pile, who controls the card, where the enemy stands and a unique card's article", () => {
    const made = mirkwoodTable(world);
    const say = (pick: Extract<Instruction, { verb: "Pick" }>["pick"]): string | null => instructionWords({ verb: "Pick", pick }, made.state, names, null);
    // Bottomless Chasm (901606:A:1): "a card in any player's hand".
    expect(say({ type: "card", control: "any", from: "hand", who: "firstPlayer" })).toBe("choose a card from any player's hand");
    expect(say({ type: "hero", control: "any", from: "discard" })).toBe("choose a hero from any player's discard pile");
    expect(say({ type: "card", control: "you", from: "hand", unique: true })).toBe("choose a unique card from your hand");
    // Ceorl's give branch (12058:A:1) picks another player, not "a player another player controls".
    expect(say({ type: "player", control: "other" })).toBe("choose another player");
    expect(say({ type: "character", control: "other", trait: "Noldor", unique: true })).toBe("choose a unique Noldor character another player controls");
    expect(say({ type: "enemy", control: "any", trait: "Goblin", staging: true, engaged: "you" })).toBe("choose a Goblin enemy in the staging area or engaged with you");
    expect(say({ type: "character", control: "any", notTraits: ["Noldor"] })).toBe("choose a non-Noldor character");
  });
});

describe("the branches of a choice that differ in cost, card kind or the enemies they hold", () => {
  const branchesOf = (id: string): string[][] => {
    const made = mirkwoodTable(world);
    const rows: string[][] = [];
    walk(EFFECTS.find((entry) => entry.id === id)?.instructions ?? [], (instruction) => {
      if (instruction.verb === "Choose") rows.push(instruction.options.map((option) => branchWords(instruction, option.id, made.state, names, null)));
    });
    return rows;
  };

  it("Tides of Fate's ready says the Attack is for the next attack (12007:A:1)", () => {
    expect(branchesOf("12007:response:1")[0]?.[0]).toBe("The players as a group spend 2 Tactics resources, then ready the defending character, then the defending character gets +3 Attack for its next attack until the end of the phase");
  });

  it("Need Brooks No Delay's non-unique and unique cards (300020:A:2)", () => {
    expect(branchesOf("300020:action:1")).toEqual([["Play a non-unique card with printed cost 2 or less from the top 10 cards of your deck for no cost", "Play a unique card with printed cost 3 or less from the top 10 cards of your deck for no cost"]]);
  });

  it("Blue Staff's side quest and Spell card (308007:A:2)", () => {
    expect(branchesOf("308007:action:1")[1]).toEqual(["Draw a side quest from the top 10 cards of your deck", "Draw a Spell card from the top 10 cards of your deck", "Do nothing"]);
  });

  it("Horn's Cry's enemies (10088:A:1, 10088:A:2)", () => {
    expect(branchesOf("10088:action:1")).toEqual([["Each enemy gets -1 Attack until the end of the phase", "Each enemy engaged with you gets -3 Attack until the end of the phase", "Each enemy engaged with another player gets -3 Attack until the end of the phase"]]);
  });

  it("keeps \"each matching card\" for a filter its words cannot say, and says a pick's cost", () => {
    const made = mirkwoodTable(world);
    const stat = (holders: Extract<Instruction, { verb: "ModifyStat" }>["holders"]): string | null => instructionWords({ verb: "ModifyStat", stat: "attack", amount: -1, until: "endOfPhase", holders }, made.state, names, null);
    // A bare enemy filter holds only the engaged enemies (src/rules/interpret/pick.ts): "each enemy" would name too many.
    expect(stat({ type: "enemy", control: "any" })).toBe("each matching card gets -1 Attack until the end of the phase");
    expect(stat({ type: "character", control: "you", committed: false })).toBe("each matching card gets -1 Attack until the end of the phase");
    expect(stat({ type: "ally", control: "you", unique: true })).toBe("each unique ally you control gets -1 Attack until the end of the phase");
    expect(instructionWords({ verb: "Pick", pick: { type: "card", control: "you", from: "deck", cardType: "ally", maxCost: 2 } }, made.state, names, null)).toBe("choose an ally with printed cost 2 or less from your deck");
    expect(instructionWords({ verb: "Pick", pick: { type: "card", control: "you", from: "deck", cardType: "player-side-quest" } }, made.state, names, null)).toBe("choose a side quest from your deck");
  });

  // The choices whose record words read the same and why the sheet still shows rows apart: the scenario's asks file words each row, or the branches' `requires` never hold together (src/rules/windows/choices.ts offers only the branches whose `requires` hold).
  const SETTLED: Readonly<Record<string, string>> = {
    "18027:forced:1": "requires: the attachment itself only when no other is there",
    "05060:whenRevealed:1": "asks: src/play/words/asks/the-siege-of-cair-andros.ts",
    "06091:setup:1": "asks: src/play/words/asks/assault-on-osgiliath.ts",
    "307099:setup:1": "asks: src/play/words/asks/sundown-on-the-shire.ts",
    "132037:whenRevealed:1": "asks: src/play/words/wilderland-asks.ts",
    "902408:whenRevealed:1": "requires: 2 or more villager tokens, or fewer and no enemy to search for",
    "506077:shadow:1": "requires: damage and retreat with an active location, both with none",
    "506078:shadow:1": "requires: damage and retreat with an active location, both with none",
    "506079:shadow:1": "requires: damage and retreat with an active location, both with none",
    "506080:shadow:1": "requires: damage and retreat with an active location, both with none",
  };

  it("no other choice of any record has two branches that read the same", () => {
    const made = mirkwoodTable(world);
    const same: string[] = [];
    for (const effect of EFFECTS) {
      walk(effect.instructions, (instruction) => {
        if (instruction.verb !== "Choose") return;
        const rows = instruction.options.map((option) => branchWords(instruction, option.id, made.state, names, null));
        if (new Set(rows).size < rows.length && !(effect.id in SETTLED)) same.push(`${effect.id}: ${rows.join(" | ")}`);
      });
    }
    expect(same).toEqual([]);
  });
});
