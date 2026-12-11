// Rules: rr.effects, rr.first-player, rr.shadow-effects, rr.attachment-cards, rr.damage, rr.cannot (data/rules/entries.json); ledger lines 306198:A:2, 306203:A:1, 306204:A:1, 306205:A:1, 306205:A:2, 306201:A:3, 306200:A:2 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Locations and treacheries).
import { describe, expect } from "vitest";

import { answer, reveal, travel, type Act } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { drive, fightEnemy, finish, idOf, resolveRecords, send, type Layout } from "../../../../test/harness/scene-kit.ts";
import { answering, ISEN, isenTable } from "../../../../test/scenarios/blood-in-the-isen/moments.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { modifiedStat } from "../../../rules/core/modified-stat.ts";
import type { PrintedCard } from "../../../rules/core/printed.ts";
import { currentQuestHas } from "../../../rules/families/quest/conditions.ts";
import { currentQuestId } from "../../../rules/families/wilderland/night-quest.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

// The shadows and the treacheries of Blood in the Isen that a spec row cannot show: a defender with real printed costs and traits (Faramir is Noble, Blade of Gondolin costs 1, Self Preservation 3), a tie, the choices of the first player.
// `lenient` skips an answer nobody asks for: the run of a `lineSpec` without the records of its line, where the expectation says what is missing (test/harness/card-spec-play.ts).
const played = (layout: Layout, act: Act | readonly Act[], effects: readonly Effect[], line: string) => playedLayout(ISEN, layout, act, effects, !effects.some((effect) => effect.lines.includes(line)));
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;
const FARAMIR = "06081";

describe("Fleet-footed Dunlending's shadow", () => {
  const fight = (effects: readonly Effect[], attached: Layout["attached"], pick?: (state: ScenarioState) => string) =>
    fightEnemy((layout: Layout) => isenTable(layout, effects, ["01039", "01042", "01072"]), "306198", "f3", { stage: "306207", side: "A", attached }, { pick });

  lineSpec("306198:A:2", "discards the attachment of the highest printed cost on the defending character: Self Preservation (3) goes, Blade of Gondolin (1) stays in play", (effects) => {
    const done = fight(effects, [{ code: "01039", to: "dh1" }, { code: "01072", to: "dh1" }]).run.state;
    expect(zoneOf(done, "01072")).toBe("discard");
    expect(zoneOf(done, "01039")).toBe("play");
  });

  lineSpec("306198:A:2", "a tie is the defending player's choice: of two attachments of cost 1 the one they pick goes", (effects) => {
    const { pick } = answering("01042");
    const done = fight(effects, [{ code: "01039", to: "dh1" }, { code: "01042", to: "dh1" }], pick).run.state;
    expect(zoneOf(done, "01042")).toBe("discard");
    expect(zoneOf(done, "01039")).toBe("play");
  });

  lineSpec("306198:A:2", "only the attachments on the defending character count: a dearer one on the other hero stays", (effects) => {
    const done = fight(effects, [{ code: "01039", to: "dh1" }, { code: "01072", to: "dh2" }]).run.state;
    expect(zoneOf(done, "01039")).toBe("discard");
    expect(zoneOf(done, "01072")).toBe("play");
  });
});

describe("Open Rebellion", () => {
  lineSpec("306205:A:1", "a Noble hero that took the damage raises the first player's threat by 1 (Faramir, with a resource)", (effects) => {
    const t = isenTable({ stage: "306207", side: "A", heroes: [{ code: FARAMIR, resources: 1 }], heroResources: 0 }, effects, [FARAMIR]);
    const out = resolveRecords(t.state, t.ctx, "306205", "whenRevealed");
    expect(out.state.cards[idOf(out.state, FARAMIR)]?.damage).toBe(1);
    expect(out.state.seats[0]?.threat).toBe(29);
  });

  lineSpec("306205:A:2", "the attacking enemy gets +2 Attack when the defending character is Noble, and +1 when it is not", (effects) => {
    const attackOf = (defender: string): number => {
      const made = fightEnemy((layout: Layout) => isenTable(layout, effects, [FARAMIR]), "306205", "f3", { stage: "306207", side: "A", heroes: [FARAMIR] }, { defender: (table) => idOf(table.state, defender) });
      return modifiedStat(made.during, made.during.cards[idOf(made.during, "f3")]!, "attack", made.ctx.cards);
    };
    expect(attackOf(FARAMIR), "Noble: 1 and 2 more").toBe(3);
    expect(attackOf("dh1"), "not Noble: 1 and 1 more").toBe(2);
  });
});

describe("Heavy Losses and Coordinated Assault", () => {
  lineSpec("306204:A:1", "each player may discard characters first: a damaged ally discarded raises nothing, and the player then deals 1 damage to 3 different characters (the 2 heroes left)", (effects) => {
    const done = played({ stage: "306207", side: "A", play: [{ code: "ally", damage: 1 }], deck: ["f0"] }, [reveal("306204"), answer("discard"), answer("ally"), answer("stop")], effects, "306204:A:1");
    expect(zoneOf(done.run.state, "ally")).toBe("discard");
    expect(done.run.state.seats[0]?.threat).toBe(28);
    expect([done.run.state.cards[idOf(done.run.state, "dh1")]?.damage, done.run.state.cards[idOf(done.run.state, "dh2")]?.damage]).toEqual([1, 1]);
  });

  lineSpec("306203:A:1", "the first player chooses the 3 kinds when more can be done: a resource, an ally, an attachment and a hand card are there, and the resource is left out", (effects) => {
    const t = isenTable({ stage: "306207", side: "A", heroResources: 1, play: ["ally"], hand: ["event"], attached: [{ code: "attachment", to: "dh1" }] }, effects);
    const { pick, asked } = answering("ally", "card from hand", "character attachment");
    const out = finish(resolveRecords(t.state, t.ctx, "306203", "whenRevealed", undefined, pick), t.ctx, pick);
    expect(asked[0]).toEqual(expect.arrayContaining(["resource", "ally", "card from hand"]));
    expect(zoneOf(out.state, "ally")).toBe("discard");
    expect(zoneOf(out.state, "event")).toBe("discard");
    expect(zoneOf(out.state, "attachment")).toBe("discard");
    expect(out.state.cards[idOf(out.state, "dh1")]?.resources, "the resource stays").toBe(1);
  });
});

describe("306201:A:3 Defensive Outcrop's shadow lasts until the end of the phase", () => {
  // The shadow is dealt to f3 in the combat phase; the player attack step follows in the same phase.
  const afterShadow = (effects: readonly Effect[]) => fightEnemy((layout: Layout) => isenTable(layout, effects), "306201", "f3", { stage: "306207", side: "A" }, { undefended: true });
  const attackers = (state: ScenarioState): string[] => [idOf(state, "dh2")];
  const damageOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;

  lineSpec("306201:A:3", "until the end of the phase a character declared as an attacker against the enemy takes 1 damage: dh2 does in the player attack step", (effects) => {
    const fought = afterShadow(effects);
    expect(fought.run.state.window?.kind).toBe("playerAttack");
    const attacked = send(fought.run, { type: "DeclareAttackers", enemyId: idOf(fought.run.state, "f3"), attackerIds: attackers(fought.run.state) }, fought.ctx);
    // The damage is a Forced effect of its own: its action window is passed.
    const resolved = drive(fought, attacked, (state) => state.stack.length === 0 && state.window?.kind === "playerAttack");
    expect(damageOn(resolved.state, "dh2")).toBe(1);
  });

  lineSpec("306201:A:3", "the mark is on the enemy until the end of the phase and gone once the next phase has begun", (effects) => {
    const fought = afterShadow(effects);
    const marked = (state: ScenarioState): boolean => state.modifiers.some((modifier) => modifier.stat === "damagesAttackers" && modifier.instanceId === idOf(state, "f3"));
    expect(marked(fought.run.state), "just before the end of the phase").toBe(true);
    const over = drive(fought, fought.run, (state) => state.phase !== "Combat");
    expect(over.state.phase).not.toBe("Combat");
    expect(marked(over.state), "just after it").toBe(false);
  });
});

describe("Contested Battleground gives Battle to the current quest", () => {
  // The players travel to it (no token on the Fords objective: the battle option is the only one) and the next round's quest phase asks the first player which quest is the current one.
  const nextQuestPhase = (effects: readonly Effect[]) => {
    const done = played({ stage: "306208", side: "B", phase: "Travel", staging: ["306200", "306206"], deck: ["f0", "f0", "f0", "f0", "f0", "f0"] }, [travel("306200")], effects, "306200:A:2");
    return { done, run: drive(done.table, done.run, (state) => state.phase === "Quest" && state.round >= 1 && state.window != null) };
  };
  const hasBattle = (state: ScenarioState, ctx: { cards: ReadonlyMap<string, PrintedCard> }) => currentQuestHas(state, "battle", ctx.cards);

  lineSpec("306200:A:2", "the current quest gains battle: the main quest card when it is current, and a side quest when the first player chooses one, while Contested Battleground stays in play", (effects) => {
    const { done, run: quest } = nextQuestPhase(effects);
    expect(hasBattle(done.run.state, done.table.ctx), "when the location becomes active").toBe(true);
    const offered = quest.state.window?.kind === "choose" ? quest.state.window.options : [];
    expect(offered).toHaveLength(2);
    const side = send(quest, { type: "Choose", optionId: offered.find((option) => option !== "main") ?? "" }, done.table.ctx);
    expect(currentQuestId(side.state)).toBe(idOf(side.state, "306206"));
    expect(hasBattle(side.state, done.table.ctx), "the side quest that is current").toBe(true);
    const main = send(quest, { type: "Choose", optionId: "main" }, done.table.ctx);
    expect(hasBattle(main.state, done.table.ctx), "the main quest card").toBe(true);
  });

  lineSpec("306200:A:2", "Battle lasts until Contested Battleground leaves play: just before it is explored the quest has it, just after it does not", (effects) => {
    const { done, run: quest } = nextQuestPhase(effects);
    const main = send(quest, { type: "Choose", optionId: "main" }, done.table.ctx);
    expect(hasBattle(main.state, done.table.ctx), "just before").toBe(true);
    // Both heroes count their Attack (4) against no Threat: the 3 quest points of the location are filled and it leaves play.
    const committed = send(main, { type: "Commit", cardIds: [done.table.hero, done.table.hero2] }, done.table.ctx);
    const after = drive(done.table, send(committed, { type: "Pass" }, done.table.ctx), (state) => state.cards[idOf(state, "306200")]?.zone !== "activeLocation");
    expect(after.state.cards[idOf(after.state, "306200")]?.zone).not.toBe("activeLocation");
    expect(hasBattle(after.state, done.table.ctx), "just after").toBe(false);
  });
});
