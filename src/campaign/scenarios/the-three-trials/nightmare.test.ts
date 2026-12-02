// Rules: rm.current-trial, rm.time-x, rm.immune-to-player-card-effects, rr.in-play-and-out-of-play, rr.engaged, rr.forced, rr.cannot, rr.travel, rr.cost, rr.attachment-cards, rr.surge, rr.effects, rr.first-player, faq.simultaneous-effects (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { modifiedStat } from "../../../rules/core/keywords.ts";
import { addModifier } from "../../../rules/core/modified-stat.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { attackBar } from "../../../rules/families/ring-maker/nightmare-bars.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { announce, answer, attachedTo, attack, cardSpecs, damageOn, deckCount, defend, flag, reveal, stagingThreat, stat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, idOf, legalIntents, legalTargets, revealFromTop, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// Card specs for The Three Trials Nightmare deck (9032): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the records
// of its line removed and fails a row that still passes. What a row cannot say is a test below whose title starts with the line id: the Barrow that is active when the Trial of Intuition begins (903201:A:3), the Spirit with two players
// that qualify, Haunted Pillars' duty to travel, Sacred Forest's choice and heal, Cursed Burden's first-player pick and the Traits it reads as they are now, and the +3 Defense that ends with the phase.
const SCENARIO = "the-three-trials";
const SETUP = "903201";
const WOLF_SPIRIT = "903202";
const BOAR_SPIRIT = "903203";
const RAVEN_SPIRIT = "903204";
const FOREST = "903205";
const PILLARS = "903206";
const BURDEN = "903207";
const ANCESTORS = "903208";
const BOARS_GUARDIAN = "08040";
const WOLFS_GUARDIAN = "08041";
const RAVENS_GUARDIAN = "08042";
const KEY_BOAR = "08043";
const KEY_WOLF = "08044";
const KEY_RAVEN = "08045";
const STRENGTH = "08036";
const PERSEVERANCE = "08037";
const INTUITION = "08038";
const BARROW = "08046";
const ENCOUNTER = announce("beginningOfPhase");

const ROWS: readonly Row[] = [
  // 903201 The Three Trials Nightmare (stage 2A of the Trial of Strength is the current quest; the Trial of Intuition is stage 4).
  { line: "903201:A:2", name: "each engaged Guardian enemy adds its Threat to the total Threat in the staging area", layout: { nightmare: SETUP, engaged: [WOLFS_GUARDIAN] }, act: [], expect: stagingThreat(2) },
  { line: "903201:A:3", name: "while the Trial of Intuition is the current trial each Guardian enemy cannot be damaged", layout: { nightmare: SETUP, stage: INTUITION, staging: [BOARS_GUARDIAN] }, act: [], expect: { expect: "flag", code: BOARS_GUARDIAN, name: "cannotTakeDamage", value: true } },
  { line: "903201:A:3", name: "while the Trial of Intuition is the current trial a Barrow in the staging area is immune to player card effects", layout: { nightmare: SETUP, stage: INTUITION, staging: [BARROW] }, act: [], expect: flag(BARROW, "immuneToPlayerCards") },
  { line: "903201:A:3", name: "while the Trial of Intuition is the current trial a Barrow that stays active is immune to player card effects too", layout: { nightmare: SETUP, stage: INTUITION, active: BARROW }, act: [], expect: flag(BARROW, "immuneToPlayerCards") },
  { line: "903201:A:3", name: "Forced: a Barrow that is the active location when the Trial of Intuition is revealed returns to the staging area", layout: { nightmare: SETUP, stage: INTUITION, active: BARROW }, act: announce("stageRevealed", undefined, { subject: "i2", seat: null }), expect: zone(BARROW, "staging") },
  // 903202 Wolf Spirit, 903203 Boar Spirit, 903204 Raven Spirit: the bonus while the Guardian is in play or the victory display, and the engagement at the beginning of the encounter phase.
  { line: "903202:A:1", name: "while Wolf's Guardian is in play each Wolf enemy gets +1 Attack", layout: { staging: [WOLF_SPIRIT, WOLFS_GUARDIAN] }, act: [], expect: stat(WOLF_SPIRIT, "attack", 6) },
  { line: "903202:A:1", name: "Wolf's Guardian in the victory display gives the bonus too", layout: { staging: [WOLF_SPIRIT], victory: [WOLFS_GUARDIAN] }, act: [], expect: stat(WOLF_SPIRIT, "attack", 6) },
  { line: "903202:A:2", name: "Forced: at the beginning of the encounter phase Wolf Spirit engages the player who controls Key of the Wolf", layout: { phase: "Encounter", staging: [WOLF_SPIRIT], claimed: [{ code: KEY_WOLF, by: "dh1" }] }, act: ENCOUNTER, expect: zone(WOLF_SPIRIT, "engaged") },
  { line: "903203:A:1", name: "while Boar's Guardian is in play each Boar enemy gets +1 Defense", layout: { staging: [BOAR_SPIRIT, BOARS_GUARDIAN] }, act: [], expect: stat(BOAR_SPIRIT, "defense", 3) },
  { line: "903203:A:2", name: "Forced: at the beginning of the encounter phase Boar Spirit engages the player who controls Key of the Boar", layout: { phase: "Encounter", staging: [BOAR_SPIRIT], claimed: [{ code: KEY_BOAR, by: "dh1" }] }, act: ENCOUNTER, expect: zone(BOAR_SPIRIT, "engaged") },
  { line: "903203:A:2", name: "Forced: Boar Spirit engages the player who is engaged with Boar's Guardian", layout: { phase: "Encounter", staging: [BOAR_SPIRIT], engaged: [BOARS_GUARDIAN] }, act: ENCOUNTER, expect: zone(BOAR_SPIRIT, "engaged") },
  { line: "903204:A:1", name: "while Raven's Guardian is in play each Raven enemy gets +1 Threat", layout: { staging: [RAVEN_SPIRIT, RAVENS_GUARDIAN] }, act: [], expect: stat(RAVEN_SPIRIT, "threat", 4) },
  { line: "903204:A:2", name: "Forced: at the beginning of the encounter phase Raven Spirit engages the player who controls Key of the Raven", layout: { phase: "Encounter", staging: [RAVEN_SPIRIT], claimed: [{ code: KEY_RAVEN, by: "dh1" }] }, act: ENCOUNTER, expect: zone(RAVEN_SPIRIT, "engaged") },
  // 903205 Sacred Forest.
  { line: "903205:A:1", name: "while Sacred Forest is in the staging area a Guardian heals 2 damage for each time counter that comes off it", layout: { staging: [FOREST, { code: BOARS_GUARDIAN, resources: 3, damage: 6 }] }, act: announce("enemyTimeCounterRemoved", BOARS_GUARDIAN), expect: damageOn(BOARS_GUARDIAN, 4) },
  { line: "903205:A:2", name: "Travel: the first player removes every time counter from an enemy in play, and the Guardian heals for each", layout: { phase: "Travel", staging: [FOREST, { code: WOLFS_GUARDIAN, resources: 2, damage: 8 }] }, act: travel(FOREST), expect: [zone(FOREST, "activeLocation"), damageOn(WOLFS_GUARDIAN, 4)] },
  // 903206 Haunted Pillars.
  { line: "903206:A:2", name: "When Revealed: the first player may return the active location to the staging area", layout: { active: "place", deck: ["f0", "f0"] }, act: [reveal(PILLARS), answer("return")], expect: [zone("place", "staging"), deckCount(2)] },
  { line: "903206:A:2", name: "When Revealed: or Haunted Pillars gains surge, which reveals the next card", layout: { active: "place", deck: ["f0", "f0"] }, act: [reveal(PILLARS), answer("surge")], expect: [zone("place", "activeLocation"), deckCount(1)] },
  // 903207 Cursed Burden and 903208 Trial of Ancestors.
  { line: "903207:A:2", name: "When Revealed: it attaches to a hero that carries a Key objective", layout: { claimed: [{ code: KEY_WOLF, by: "dh1" }], deck: ["f0"] }, act: reveal(BURDEN), expect: attachedTo(BURDEN, "dh1") },
  { line: "903207:A:2", name: "the attached hero cannot commit to the quest", layout: { claimed: [{ code: KEY_WOLF, by: "dh1" }], deck: ["f0"] }, act: reveal(BURDEN), expect: flag("dh1", "cannotQuest") },
  { line: "903208:A:1", name: "When Revealed: it attaches to the current quest and each non-unique character gets -1 Willpower", layout: { stage: STRENGTH, play: ["ally"], deck: ["f0"] }, act: reveal(ANCESTORS), expect: [attachedTo(ANCESTORS, STRENGTH), stat("ally", "willpower", 0)] },
  { line: "903208:A:2", name: "Shadow: the attacker gets +10 Attack when the defending character is not unique", layout: { play: ["ally"] }, act: [attack("f3", { shadow: ANCESTORS }), defend("ally")], expect: zone("ally", "discard") },
];

if (ROWS.length > 0) cardSpecs(SCENARIO, ROWS);
else describe("the-three-trials Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));

const at = (layout: Layout, effects?: Parameters<typeof tableFromLayout>[2]) => tableFromLayout(SCENARIO, layout, effects);

describe("903201:A:3 the Barrows of the Trial of Intuition", () => {
  lineSpec("903201:A:3", "the players cannot travel to a Barrow while the Trial of Intuition is the current trial, and can in another trial", (effects) => {
    const canTravel = (stage: string) => {
      const t = at({ nightmare: SETUP, stage, phase: "Travel", staging: [BARROW] }, { effects });
      return legalTargets(t.state, { type: "Travel" }, t.ctx).includes(idOf(t.state, BARROW));
    };
    expect(canTravel(PERSEVERANCE)).toBe(true);
    expect(canTravel(INTUITION)).toBe(false);
  });

  lineSpec("903201:A:3", "a Barrow that is active when the Trial of Intuition is revealed returns to the staging area; another location stays active", (effects) => {
    const barrow = at({ nightmare: SETUP, stage: INTUITION, active: BARROW }, { effects });
    const place = at({ nightmare: SETUP, stage: INTUITION, active: "place" }, { effects });
    const heard = (made: typeof barrow) => {
      const steps: never[] = [];
      return settle(fireForced({ ...made.state, window: null, mode: "stopped" as const }, { trigger: "stageRevealed", seat: null, subject: made.state.questStage ?? "" }, made.ctx, steps), made.ctx, steps);
    };
    expect(heard(barrow).cards[idOf(barrow.state, BARROW)]?.zone).toBe("staging");
    expect(heard(place).cards[idOf(place.state, "place")]?.zone).toBe("activeLocation");
  });
});

describe("903202:A:2 the Spirit with two players that qualify", () => {
  lineSpec("903202:A:2", "with two players that qualify the first player chooses which one the Spirit engages", (effects) => {
    const t = at({ seats: 2, firstPlayer: 1, phase: "Encounter", staging: [WOLF_SPIRIT], claimed: [{ code: KEY_WOLF, by: "dh1" }], engaged: [{ code: WOLFS_GUARDIAN, seat: 1 }] }, { effects });
    const steps: never[] = [];
    const heard = settle(fireForced({ ...t.state, window: null, mode: "stopped" as const }, { trigger: "beginningOfPhase", seat: 0 }, t.ctx, steps), t.ctx, steps);
    expect(heard.window?.kind).toBe("choose");
    expect(heard.activeSeat).toBe(1);
  });

  lineSpec("903202:A:2", "with no player that qualifies the Spirit stays in the staging area", (effects) => {
    const t = at({ phase: "Encounter", staging: [WOLF_SPIRIT, KEY_BOAR] }, { effects });
    const steps: never[] = [];
    const heard = settle(fireForced({ ...t.state, window: null, mode: "stopped" as const }, { trigger: "beginningOfPhase", seat: 0 }, t.ctx, steps), t.ctx, steps);
    expect(heard.cards[idOf(t.state, WOLF_SPIRIT)]?.zone).toBe("staging");
    const keyed = at({ phase: "Encounter", staging: [WOLF_SPIRIT], claimed: [{ code: KEY_WOLF, by: "dh1" }] }, { effects });
    const engaged = settle(fireForced({ ...keyed.state, window: null, mode: "stopped" as const }, { trigger: "beginningOfPhase", seat: 0 }, keyed.ctx, []), keyed.ctx, []);
    expect(engaged.cards[idOf(keyed.state, WOLF_SPIRIT)]?.zone).toBe("engaged");
  });
});

describe("903205:A:2 Sacred Forest's Travel cost", () => {
  lineSpec("903205:A:2", "the first player chooses one enemy with a time counter and only its counters come off", (effects) => {
    const layout: Layout = { phase: "Travel", staging: [FOREST, { code: WOLFS_GUARDIAN, resources: 2, damage: 8 }, { code: BOARS_GUARDIAN, resources: 3, damage: 6 }] };
    const done = playedLayout(SCENARIO, layout, [travel(FOREST), answer(BOARS_GUARDIAN)], effects, !effects.some((effect) => effect.lines.includes("903205:A:2")));
    const state = done.run.state;
    // The Boar's Guardian lost its 3 counters and healed 6; the Wolf's Guardian kept its counters and its damage.
    expect(state.cards[idOf(state, WOLFS_GUARDIAN)]?.resources).toBe(2);
    expect(state.cards[idOf(state, WOLFS_GUARDIAN)]?.damage).toBe(8);
    expect(state.cards[idOf(state, BOARS_GUARDIAN)]?.damage).toBe(0);
  });

  lineSpec("903205:A:2", "the players cannot travel to Sacred Forest while no enemy in play holds a time counter", (effects) => {
    const canTravel = (resources: number) => {
      const t = at({ phase: "Travel", staging: [FOREST, { code: RAVENS_GUARDIAN, resources }] }, { effects });
      return legalTargets(t.state, { type: "Travel" }, t.ctx).includes(idOf(t.state, FOREST));
    };
    expect(canTravel(1)).toBe(true);
    expect(canTravel(0)).toBe(false);
  });

  lineSpec("903205:A:1", "the heal is read for each counter the Travel cost removes: Sacred Forest is still in the staging area while the cost is paid", (effects) => {
    const done = playedLayout(SCENARIO, { phase: "Travel", staging: [FOREST, { code: WOLFS_GUARDIAN, resources: 3, damage: 9 }] }, travel(FOREST), effects);
    const state = done.run.state;
    expect(state.cards[idOf(state, FOREST)]?.zone).toBe("activeLocation");
    expect(state.cards[idOf(state, WOLFS_GUARDIAN)]?.damage).toBe(3);
  });
});

describe("903206:A:1 Haunted Pillars' duty to travel", () => {
  lineSpec("903206:A:1", "with no active location the players must travel to Haunted Pillars: no other location and no decline is offered", (effects) => {
    const t = at({ phase: "Travel", staging: [PILLARS, "place"] }, { effects });
    expect(legalTargets(t.state, { type: "Travel" }, t.ctx)).toEqual([idOf(t.state, PILLARS)]);
    expect(legalIntents(t.state, t.ctx).some((intent) => intent.type === "DeclineTravel")).toBe(false);
  });

  lineSpec("903206:A:1", "with an active location there is no option to travel, so nothing is forced", (effects) => {
    const t = at({ phase: "Travel", active: "place", staging: [PILLARS] }, { effects });
    const forced = legalTargets(t.state, { type: "Travel" }, t.ctx).length === 1 && !legalIntents(t.state, t.ctx).some((intent) => intent.type === "DeclineTravel");
    expect(forced).toBe(false);
    const free = at({ phase: "Travel", staging: [PILLARS, "place"] }, { effects });
    expect(legalIntents(free.state, free.ctx).some((intent) => intent.type === "DeclineTravel")).toBe(false);
  });
});

describe("903206:A:2 the return needs an active location, 903206:A:3 the +3 Defense lasts until the end of the phase", () => {
  lineSpec("903206:A:2", "the return is offered only with an active location: with none Haunted Pillars gains surge at once", (effects) => {
    const t = at({ deck: ["f0", "f0"] }, { effects });
    const steps: never[] = [];
    const revealed = revealFromTop(t.state, t.ctx, PILLARS, steps);
    expect(revealed.state.window?.kind).not.toBe("choose");
    const withActive = at({ active: "place", deck: ["f0", "f0"] }, { effects });
    const asked = revealFromTop(withActive.state, withActive.ctx, PILLARS, []);
    expect(asked.state.window?.kind).toBe("choose");
  });

  lineSpec("903206:A:3", "the +3 Defense lasts until the end of the phase: the attacker has it while the attack goes on", (effects) => {
    const fought = fightEnemy((made: Layout) => at(made, { effects }), PILLARS, "f3", {}, { undefended: true });
    const during = fought.during;
    expect(modifiedStat(during, during.cards[idOf(during, "f3")]!, "defense", fought.made.cards)).toBe(4);
  });
});

describe("903207:A:2 Cursed Burden (Limit 1 per hero)", () => {
  it("903207:A:2 a second Cursed Burden is not attached to a hero that already carries one: Limit 1 per hero, so it is discarded", () => {
    const layout: Layout = { claimed: [{ code: KEY_WOLF, by: "dh1" }], deck: ["f0", "f0", "f0"] };
    const done = playedLayout(SCENARIO, layout, [reveal(BURDEN), reveal(BURDEN)]);
    const state = done.run.state;
    const attached = Object.values(state.cards).filter((card) => card.code === BURDEN && card.zone === "attached");
    expect(attached).toHaveLength(1);
    expect(attached[0]?.host).toBe(idOf(state, "dh1"));
    expect(Object.values(state.cards).filter((card) => card.code === BURDEN && card.zone === "encounterDiscard")).toHaveLength(1);
  });

  lineSpec("903207:A:2", "the first player chooses the hero, not the revealing player", (effects) => {
    const t = at({ seats: 2, firstPlayer: 1, claimed: [{ code: KEY_WOLF, by: "dh1" }, { code: KEY_BOAR, by: "dh2" }], deck: ["f0"] }, { effects });
    const revealed = revealFromTop({ ...t.state, window: null }, t.ctx, BURDEN, [], 0);
    expect(revealed.state.window?.kind).toBe("choose");
    expect(revealed.state.activeSeat).toBe(1);
  });

  lineSpec("903207:A:2", "the hero cannot attack an enemy that shares a Trait with an attached Key, the Traits read as they are now", (effects) => {
    const layout: Layout = { claimed: [{ code: KEY_WOLF, by: "dh1" }], engaged: [RAVENS_GUARDIAN, WOLFS_GUARDIAN], deck: ["f0"] };
    const done = playedLayout(SCENARIO, layout, reveal(BURDEN), effects);
    const state = done.run.state;
    const hero = idOf(state, "dh1");
    const reason = (at: typeof state, enemy: string) => attackBar(at, idOf(at, enemy), printedOf(done.table.cards, "dh1"), printedOf(done.table.cards, enemy), hero, done.table.cards);
    expect(reason(state, WOLFS_GUARDIAN)).not.toBeNull();
    expect(reason(state, RAVENS_GUARDIAN)).toBeNull();
    const raven = idOf(state, RAVENS_GUARDIAN);
    const gained = { ...state, modifiers: [...state.modifiers, { instanceId: raven, sourceId: "gain", stat: "traitGained" as const, trait: "Wolf", amount: 1, until: "endOfGame" as const }] };
    expect(reason(gained, RAVENS_GUARDIAN)).not.toBeNull();
  });
});

describe("903208:A:1 and 903208:A:2 Trial of Ancestors", () => {
  lineSpec("903208:A:1", "a non-unique character cannot attack an enemy that gained a Trait of the current trial's Key; a unique one can", (effects) => {
    const layout: Layout = { stage: STRENGTH, staging: [KEY_WOLF], engaged: [RAVENS_GUARDIAN], play: ["ally"], deck: ["f0"] };
    const done = playedLayout(SCENARIO, layout, reveal(ANCESTORS), effects);
    const state = done.run.state;
    const key = idOf(state, KEY_WOLF);
    const marked = addModifier(state, key, state.questStage ?? "", "trialKey", 1, "endOfGame");
    const ally = idOf(marked, "ally");
    const gained = { ...marked, modifiers: [...marked.modifiers, { instanceId: idOf(marked, RAVENS_GUARDIAN), sourceId: "gain", stat: "traitGained" as const, trait: "Wolf", amount: 1, until: "endOfGame" as const }] };
    const reason = (at: typeof marked, unique: boolean) => attackBar(at, idOf(at, RAVENS_GUARDIAN), { ...printedOf(done.table.cards, "ally"), isUnique: unique }, printedOf(done.table.cards, RAVENS_GUARDIAN), ally, done.table.cards);
    expect(reason(marked, false)).toBeNull();
    expect(reason(gained, false)).not.toBeNull();
    expect(reason(gained, true)).toBeNull();
  });

  lineSpec("903208:A:2", "the attacker gets +10 Attack only when the defending character is not unique", (effects) => {
    const fight = (unique: boolean) =>
      fightEnemy((made: Layout) => at(made, { effects }), ANCESTORS, "f3", { play: ["ally"] }, {
        defender: (made) => idOf(made.state, "ally"),
        tweak: (state, made) => {
          made.cards.set("ally", { ...printedOf(made.cards, "ally"), isUnique: unique });
          return state;
        },
      });
    const during = (unique: boolean) => {
      const fought = fight(unique);
      return modifiedStat(fought.during, fought.during.cards[idOf(fought.during, "f3")]!, "attack", fought.made.cards);
    };
    expect(during(false)).toBe(11);
    expect(during(true)).toBe(1);
  });
});
