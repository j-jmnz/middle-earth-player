// Rules: rr.forced, rr.shadow-effects, rr.damage, rr.travel, rr.surge, alep.vast, alep.errata.300021, alep.errata.300022, alep.errata.300023, alep.errata.300024 (data/rules/entries.json); ledger lines of The Horse Lord's Ire (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect } from "vitest";

import { announce, answer, attack, defend, reveal } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { codesIn, idOf } from "../../../../test/harness/scene-kit.ts";
import type { Layout } from "../../../../test/harness/scene-kit.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { ID, damageOf } from "./kit.ts";

// The false cases of the Rohan locations' corrected wording (alep.errata.300021 to alep.errata.300024) and of the cards that read the active location: a vast active location stops each Forced effect and starts each Shadow effect; no active location, or one that is not
// vast, is the opposite. `place` is a location with no keyword. The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28; `f3` attacks for 1.
const VAST = "300024";
const END_OF_TRAVEL = announce("endOfPhase", undefined, { seat: null, phase: "Travel" });
const state = (layout: Layout, acts: Parameters<typeof playedLayout>[2], effects: Parameters<typeof playedLayout>[3]): ScenarioState => playedLayout(ID, layout, acts, effects, true).run.state;
const NO_ACTIVE = "no active location";
const NON_VAST = "an active location with no Vast keyword";
const VAST_ACTIVE = "a vast active location";

describe("300021:A:2 to 300024:A:2 the Forced effects of the Rohan locations (alep.errata.300021 to alep.errata.300024)", () => {
  lineSpec("300021:A:2", "alep.errata.300021: each player deals 1 damage to a character with no active location and with a non-vast one, and none with a vast active location", (effects) => {
    const hurt = (active?: string) => {
      const after = state({ phase: "Travel", staging: ["300021"], ...(active ? { active } : {}) }, [END_OF_TRAVEL, answer("dh1")], effects);
      return damageOf(after, "dh1") + damageOf(after, "dh2");
    };
    expect(hurt(), NO_ACTIVE).toBe(1);
    expect(hurt("place"), NON_VAST).toBe(1);
    expect(hurt(VAST), VAST_ACTIVE).toBe(0);
  });

  lineSpec("300022:A:2", "alep.errata.300022: each player exhausts an ally with no active location and with a non-vast one, and none with a vast active location", (effects) => {
    const exhaustedAfter = (active?: string) => state({ phase: "Travel", staging: ["300022"], play: ["ally"], ...(active ? { active } : {}) }, END_OF_TRAVEL, effects).cards[idOf(state({ staging: [], play: ["ally"] }, [], effects), "ally")]?.exhausted === true;
    expect(exhaustedAfter(), NO_ACTIVE).toBe(true);
    expect(exhaustedAfter("place"), NON_VAST).toBe(true);
    expect(exhaustedAfter(VAST), VAST_ACTIVE).toBe(false);
  });

  lineSpec("300023:A:2", "alep.errata.300023: each player discards 1 card from the hand with no active location and with a non-vast one, and none with a vast active location", (effects) => {
    const discarded = (active?: string) => codesIn(state({ phase: "Travel", staging: ["300023"], hand: ["event"], ...(active ? { active } : {}) }, END_OF_TRAVEL, effects), "discard").length;
    expect(discarded(), NO_ACTIVE).toBe(1);
    expect(discarded("place"), NON_VAST).toBe(1);
    expect(discarded(VAST), VAST_ACTIVE).toBe(0);
  });

  lineSpec("300024:A:2", "alep.errata.300024: each player raises their threat by 1 with no active location and with a non-vast one, and not with a vast active location", (effects) => {
    const threatAfter = (active?: string) => state({ phase: "Travel", staging: ["300024"].filter(() => active !== VAST).concat(active === VAST ? ["300022"] : []), ...(active ? { active } : {}) }, END_OF_TRAVEL, effects).seats[0]?.threat;
    expect(threatAfter(), NO_ACTIVE).toBe(29);
    expect(threatAfter("place"), NON_VAST).toBe(29);
    expect(threatAfter(VAST), VAST_ACTIVE).toBe(28);
  });
});

describe("300021:A:3 to 300025:A:2 the Shadow effects of the Rohan cards need a vast active location", () => {
  // The defending character is dh1 (defense 2, the attacker's attack 1: it takes no damage from the attack itself).
  const defended = (shadow: string, layout: Layout, effects: Parameters<typeof playedLayout>[3]): ScenarioState => state({ engaged: ["f3"], ...layout }, [attack("f3", { shadow }), defend("dh1")], effects);

  lineSpec("300021:A:3", "alep.errata.300021: the defending character takes 1 damage with a vast active location, none with no active location or a non-vast one", (effects) => {
    expect(damageOf(defended("300021", { active: VAST }, effects), "dh1"), VAST_ACTIVE).toBe(1);
    expect(damageOf(defended("300021", {}, effects), "dh1"), NO_ACTIVE).toBe(0);
    expect(damageOf(defended("300021", { active: "place" }, effects), "dh1"), NON_VAST).toBe(0);
  });

  lineSpec("300022:A:3", "alep.errata.300022: the attacking enemy attacks again with a vast active location, once only with no active location or a non-vast one", (effects) => {
    const hits = (layout: Layout) => damageOf(state({ engaged: ["f3"], ...layout }, attack("f3", { shadow: "300022", undefended: true }), effects), "dh1");
    expect(hits({ active: VAST }), VAST_ACTIVE).toBe(2);
    expect(hits({}), NO_ACTIVE).toBe(1);
    expect(hits({ active: "place" }), NON_VAST).toBe(1);
  });

  lineSpec("300023:A:3", "alep.errata.300023: an attachment of the defending character is discarded with a vast active location, not with no active location or a non-vast one", (effects) => {
    const lost = (layout: Layout) => codesIn(defended("300023", { attached: [{ code: "attachment", to: "dh1" }], ...layout }, effects), "discard").length;
    expect(lost({ active: VAST }), VAST_ACTIVE).toBe(1);
    expect(lost({}), NO_ACTIVE).toBe(0);
    expect(lost({ active: "place" }), NON_VAST).toBe(0);
  });

  lineSpec("300024:A:3", "alep.errata.300024: you raise your threat by 2 with a vast active location, not with no active location or a non-vast one", (effects) => {
    const raised = (layout: Layout) => state({ engaged: ["f3"], ...layout }, attack("f3", { shadow: "300024", undefended: true }), effects).seats[0]?.threat;
    expect(raised({ active: "300021" }), VAST_ACTIVE).toBe(30);
    expect(raised({}), NO_ACTIVE).toBe(28);
    expect(raised({ active: "place" }), NON_VAST).toBe(28);
  });

  lineSpec("300025:A:2", "the defending character cannot ready with a vast active location until the end of the round, and may with no active location or a non-vast one", (effects) => {
    const barred = (layout: Layout) => flagged(defended("300025", layout, effects), idOf(defended("300025", layout, effects), "dh1"), "cannotReady");
    expect(barred({ active: VAST }), VAST_ACTIVE).toBe(true);
    expect(barred({}), NO_ACTIVE).toBe(false);
    expect(barred({ active: "place" }), NON_VAST).toBe(false);
  });
});

describe("300025:A:2 lasts until the end of the round: the bar is a modifier that ends then, not a mark that stays", () => {
  lineSpec("300025:A:2", "the defending character's bar on readying ends at the end of the round", (effects) => {
    const after = state({ engaged: ["f3"], active: VAST }, [attack("f3", { shadow: "300025" }), defend("dh1")], effects);
    const bars = after.modifiers.filter((modifier) => modifier.stat === "cannotReady" && modifier.instanceId === idOf(after, "dh1"));
    expect(bars.map((modifier) => modifier.until), "one bar, until the end of the round").toEqual(["endOfRound"]);
  });
});

describe("300026:A:2 The Green Sea: the Forced effect needs no vast location in the staging area", () => {
  lineSpec("300026:A:2", "a vast location is added with none in the staging area, and none is added with one there", (effects) => {
    const begin = announce("beginningOfPhase", undefined, { seat: null, phase: "Travel" });
    const empty = state({ phase: "Travel", staging: ["300026"], deck: ["f0", "300021", "f3"] }, begin, effects);
    expect(codesIn(empty, "staging").includes("300021"), "no vast location in the staging area").toBe(true);
    const held = state({ phase: "Travel", staging: ["300026", "300022"], deck: ["f0", "300021", "f3"] }, begin, effects);
    expect(codesIn(held, "staging").includes("300021"), "a vast location is there already").toBe(false);
  });

  lineSpec("300025:A:1", "the card gains surge with no restricted attachment ready, and not with a ready restricted Mount a hero holds", (effects) => {
    const revealed = (layout: Layout) => codesIn(state({ deck: ["f0"], ...layout }, reveal("300025"), effects), "staging").includes("f0");
    expect(revealed({}), "no restricted attachment").toBe(true);
    expect(revealed({ claimed: [{ code: "300072", by: "dh1" }] }), "a ready Mount").toBe(false);
    expect(revealed({ claimed: [{ code: "300072", by: "dh1" }], exhaustedCards: ["300072"] }), "an exhausted Mount").toBe(true);
  });
});
