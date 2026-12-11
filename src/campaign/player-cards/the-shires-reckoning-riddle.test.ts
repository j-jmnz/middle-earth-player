// Rules: rr.guarded, rr.search, rr.immune, rr.shadow-effects (data/rules/entries.json); alep.faq-307022.
// The Riddle-game (307022) and Hungry Creature (307023), each printed line tested from the words on the card (data/printed/player-cards.json). The table kit is test/player-cards/tsr-kit.ts.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import type { Effect } from "../../catalog/boundary.ts";
import type { PlayerIntent } from "../../rules/core/intents.ts";
import { flagged, type ScenarioState } from "../../rules/core/state.ts";
import { settle } from "../../rules/engine/machine.ts";
import { reduce } from "../../rules/engine/reduce.ts";
import { immuneToSource } from "../../rules/families/misc/guards.ts";
import { dealAdditionalShadow } from "../../rules/interpret/interpret.ts";
import { CARD, ELENA, HOBBIT, ITEM, PRESENT, PRESENT_RECORD, RIDDLE, TREACHERY, WARRIOR, WEAK, started } from "../../../test/player-cards/tsr-kit.ts";

// A hand with both costs: Items (cost 2) and Cards (cost 0) alternate in the deck below the contract.
const DECK = [RIDDLE, ...Array.from({ length: 24 }, (_, at) => (at % 2 === 0 ? ITEM : CARD))];
type Game = { state: ScenarioState; ctx: { effects: readonly Effect[]; cards: ReturnType<typeof started>["ctx"]["cards"] } };

const open = (effects: readonly Effect[], encounter: readonly string[] = [], heroes: readonly string[] = [HOBBIT]): Game => started([...effects, PRESENT_RECORD], heroes, DECK, 4, encounter);
const send = (game: Game, intent: PlayerIntent): Game => {
  const result = reduce(game.state, intent, game.ctx);
  if (!result.ok) throw new Error(result.reason);
  return { ...game, state: result.state };
};
const codeId = (state: ScenarioState, code: string): string => Object.values(state.cards).find((card) => card.code === code)?.id ?? "";
const options = (state: ScenarioState): string[] => (state.window?.kind === "choose" ? [...state.window.options] : []);
// The Creature is dealt a shadow card from the encounter deck and the engine settles what answers it.
const deal = (game: Game): Game => ({ ...game, state: settle(dealAdditionalShadow(game.state, codeId(game.state, "307023"), [], game.ctx), game.ctx, []) });
const handIds = (state: ScenarioState, code: string): string[] => (state.seats[0]?.hand ?? []).filter((id) => state.cards[id]?.code === code);

describe("The Riddle-game (307022:A:1, B:1, B:2, B:3)", () => {
  // "Setup: Choose a hero you control to be the Thief. If the Thief has the Hobbit trait, place 1 progress token here. Choose an attachment in your collection with the guarded (X) keyword to be the Birthday-present. Attach it to the Thief, ignoring
  // the guarded (X) keyword. Search your collection for Hungry Creature and put it into play engaged with you. Flip this card over.": a Hobbit Thief puts 1 progress token on the contract, a Warrior does not; the present is attached to the Thief,
  // Hungry Creature is engaged with the player and the contract shows side B.
  lineSpec("307022:A:1", "The Riddle-game: the Thief, the Birthday-present, Hungry Creature engaged, a progress token for a Hobbit Thief, then the flip", (effects) => {
    const game = open(effects);
    const contract = codeId(game.state, RIDDLE);
    expect(game.state.cards[contract]).toMatchObject({ face: "B", zone: "play", progress: 1 });
    expect(game.state.cards[codeId(game.state, PRESENT)]).toMatchObject({ host: codeId(game.state, HOBBIT), zone: "play" });
    expect(game.state.cards[codeId(game.state, "307023")]).toMatchObject({ zone: "engaged", controller: 0 });
    expect(flagged(game.state, codeId(game.state, HOBBIT), "theThief")).toBe(true);
    const warrior = open(effects, [], [WARRIOR]);
    expect(warrior.state.cards[codeId(warrior.state, RIDDLE)]?.progress).toBe(0);
  });

  // "The Thief cannot be discarded from play or ready more than once per phase.": the chosen hero holds the three flags, the other hero holds none.
  lineSpec("307022:B:1", "The Riddle-game: only the Thief cannot be discarded or ready more than once per phase", (effects) => {
    let game = open(effects, [], [HOBBIT, ELENA]);
    expect(options(game.state).length).toBeGreaterThan(0);
    game = send(game, { type: "Choose", optionId: codeId(game.state, HOBBIT) });
    const [thief, other] = [codeId(game.state, HOBBIT), codeId(game.state, ELENA)];
    for (const flag of ["readyOncePerPhase", "cannotBeDiscardedByPlayer", "cannotBeDiscardedByEncounter"] as const) {
      expect(flagged(game.state, thief, flag)).toBe(true);
      expect(flagged(game.state, other, flag)).toBe(false);
    }
  });

  // "Forced: After you place a third progress token here, remove Hungry Creature and The Riddle-game from the game.": the Hobbit Setup placed the first token, two more are placed by the Creature's answers (a Threat 2 shadow card and an Item of cost 2).
  lineSpec("307022:B:2", "The Riddle-game: after the third progress token, Hungry Creature and the contract are removed", (effects) => {
    let game = open(effects, [WEAK, WEAK]);
    for (let token = 0; token < 2; token += 1) {
      game = deal(game);
      expect(options(game.state)).toEqual(["discard", "damage"]);
      game = send(game, { type: "Choose", optionId: "discard" });
      game = { ...game, state: settle(game.state, game.ctx, []) };
    }
    expect(game.state.cards[codeId(game.state, RIDDLE)]?.zone).toBe("removed");
    expect(game.state.cards[codeId(game.state, "307023")]?.zone).toBe("removed");
    expect(game.state.cards[codeId(game.state, HOBBIT)]?.zone).toBe("heroes");
  });

  // "Forced: After you place a third damage token here, remove Hungry Creature, the Thief, the Birthday-present, and The Riddle-game from the game.": three damage tokens remove all four.
  lineSpec("307022:B:3", "The Riddle-game: after the third damage token, the Creature, the Thief, the Birthday-present and the contract are removed", (effects) => {
    // Elena stays: the Thief is the one hero removed, and a player with no hero is eliminated.
    let game = open(effects, [WEAK, WEAK, WEAK], [HOBBIT, ELENA]);
    game = send(game, { type: "Choose", optionId: codeId(game.state, HOBBIT) });
    for (let token = 0; token < 3; token += 1) {
      game = deal(game);
      game = send(game, { type: "Choose", optionId: "damage" });
      game = { ...game, state: settle(game.state, game.ctx, []) };
    }
    for (const code of [RIDDLE, "307023", HOBBIT, PRESENT]) expect(game.state.cards[codeId(game.state, code)]?.zone).toBe("removed");
    expect(game.state.cards[codeId(game.state, ELENA)]?.zone).toBe("heroes");
  });
});

describe("Hungry Creature (307023:A:1, A:2)", () => {
  // "Cannot attack or be attacked. Immune to other card effects (except for The Riddle-game).": the Creature holds the flags; the contract's effect may reach it, another card's may not.
  lineSpec("307023:A:1", "Hungry Creature: cannot attack or be attacked, immune to card effects except The Riddle-game's", (effects) => {
    const game = open(effects);
    const creature = codeId(game.state, "307023");
    for (const flag of ["cannotAttack", "cannotBeAttacked"] as const) expect(flagged(game.state, creature, flag)).toBe(true);
    expect(immuneToSource(game.state, creature, codeId(game.state, PRESENT), game.ctx)).toBe(true);
    expect(immuneToSource(game.state, creature, codeId(game.state, RIDDLE), game.ctx)).toBe(false);
  });

  // "Forced: When Hungry Creature is dealt a shadow card, look at it and note its Threat. The engaged player may discard a card from their hand with a matching printed cost to place 1 progress token on The Riddle-game. Otherwise, place 1 damage token on The Riddle-game.":
  // a Threat 2 shadow card matches the Item (cost 2) and not the Card (cost 0): discarding it adds a progress token, declining adds a damage token; a treachery counts as Threat 0 and matches the Card.
  lineSpec("307023:A:2", "Hungry Creature: a shadow card's Threat against a hand card's printed cost, a progress token or a damage token", (effects) => {
    const threat2 = deal(open(effects, [WEAK]));
    const contract = codeId(threat2.state, RIDDLE);
    expect(options(threat2.state)).toEqual(["discard", "damage"]);
    const items = handIds(threat2.state, ITEM).length;
    const discarded = send(threat2, { type: "Choose", optionId: "discard" });
    expect(handIds(discarded.state, ITEM)).toHaveLength(items - 1);
    expect(discarded.state.cards[contract]?.progress).toBe(2);
    const declined = send(deal(open(effects, [WEAK])), { type: "Choose", optionId: "damage" });
    expect(declined.state.cards[contract]).toMatchObject({ damage: 1, progress: 1 });
    const treachery = deal(open(effects, [TREACHERY]));
    const cards = handIds(treachery.state, CARD).length;
    const answered = send(treachery, { type: "Choose", optionId: "discard" });
    expect(handIds(answered.state, CARD)).toHaveLength(cards - 1);
    expect(handIds(answered.state, ITEM)).toHaveLength(handIds(treachery.state, ITEM).length);
  });

});
