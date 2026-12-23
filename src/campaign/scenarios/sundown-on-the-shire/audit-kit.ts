import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import type { PlayerIntent, ReduceContext } from "../../../rules/engine/reduce.ts";
import { tableFromLayout, type Layout } from "../../../../test/harness/layout.ts";
import { drive, fight, finish, revealFromTop, legalIntents, legalTargets, opened, opening, run, send, type ScenePhase } from "../../../../test/harness/scene-kit.ts";

// The table of the audit of Sundown on the Shire (docs/agents/card-audit.md): a layout with the Wolf deck made as the Setup makes it (alep.wolf-deck).

export const CODE = { pack: "307063", woodyEnd: "307064", morning: "307065", sunset: "307066", pig: "307067", biddy: "307068", mertle: "307069", edith: "307070", duchess: "307071", bloodfeather: "307072", hungry: "307073", talk: "307074", sundown: "307075", ate: "307076", fox: "307077", peck: "307078", fowl: "307079", pup: "307035", scout: "307036", hunter: "307037", defender: "307038", great: "307039", journey: "307099", woods: "307100", camp: "307101", flight: "307102" } as const;

export type Game = { state: ScenarioState; ctx: ReduceContext };
export type Setup = Layout & { wolves?: readonly string[]; extra?: readonly string[] };

export function ids(state: ScenarioState, code: string): string[] {
  return Object.values(state.cards).filter((card) => card.code === code).map((card) => card.id);
}
export const id = (state: ScenarioState, code: string): string => ids(state, code)[0]!;
export const card = (game: Game, code: string) => game.state.cards[id(game.state, code)]!;
export const zone = (game: Game, code: string): string => card(game, code).zone;
export const stat = (game: Game, code: string, which: Parameters<typeof modifiedStat>[2]): number => modifiedStat(game.state, card(game, code), which, game.ctx.cards);
export const wolfDeck = (game: Game): string[] => pileOf(game.state, "wolfDeck").map((one) => game.state.cards[one]!.code);
export const wolfDiscard = (game: Game): string[] => pileOf(game.state, "wolfDiscard").map((one) => game.state.cards[one]!.code);
export const engaged = (game: Game, seat = 0): string[] => game.state.seats[seat]!.engaged.map((one) => game.state.cards[one]!.code);
export const threat = (game: Game, seat = 0): number => game.state.seats[seat]!.threat;
export const codes = (game: Game, where: string): string[] => Object.values(game.state.cards).filter((one) => one.zone === where).map((one) => one.code).sort();

/** Morning and Sunset lie in staging by name; `upgraded` shows their side B (Midday, Night). */
export const midday = (resources = 0) => ({ code: CODE.morning, resources, upgraded: true as const });
export const night = { code: CODE.sunset, upgraded: true as const };

export function table(effects: readonly Effect[], setup: Setup = {}): Game {
  const { wolves = [], extra, ...layout } = setup;
  const seats = layout.seats ?? 1;
  const chickens = (layout.play ?? []).filter((item) => typeof item === "object" && /^30706[7-9]|^307070/.test(item.code));
  const made = tableFromLayout("sundown-on-the-shire", { deck: ["f0", "f0", "f0", "f0", "f0", "f0"], deckOf: ["filler", "filler", "filler", "filler", "filler", "filler"], threat: [28, 28], ...layout, setAside: [...wolves, ...(layout.setAside ?? [])] }, { effects, ...(extra ? { extra } : {}) });
  let state = made.state;
  for (const item of chickens) {
    const code = typeof item === "string" ? item : item.code;
    state = updateCard(state, id(state, code), { claimed: true });
  }
  if (wolves.length > 0) state = run(made, state, { verb: "SundownBuildWolfDeck" } as Instruction);
  // The deck in the order the test names, the first on top.
  const rest = [...pileOf(state, "wolfDeck")];
  const order: string[] = [];
  for (const code of wolves) {
    const next = rest.find((one) => state.cards[one]!.code === code);
    if (next) {
      order.push(next);
      rest.splice(rest.indexOf(next), 1);
    }
  }
  state = { ...state, piles: { ...state.piles, wolfDeck: [...order, ...rest] } };
  if (seats === 2 && layout.phase == null) state = { ...state, activeSeat: 0 };
  return { state: opened({ state, ctx: made.ctx }).state, ctx: made.ctx };
}

export type Pick = (state: ScenarioState) => string;
export const first: Pick = (state) => (state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "");
/** A choice takes the first of these (an option name, or the code of a card) it offers, else the first option. */
export const prefer = (...wanted: readonly string[]): Pick => (state) => {
  if (state.window?.kind !== "choose") return "";
  const options = state.window.options;
  for (const want of wanted) {
    const found = options.find((one) => one === want || state.cards[one]?.code === want);
    if (found) return found;
  }
  return options[0] ?? "";
};

export const legal = (game: Game) => legalIntents(game.state, game.ctx);
export const targets = (game: Game, type: PlayerIntent["type"]) => legalTargets(game.state, { type } as never, game.ctx);
export function act(game: Game, intent: PlayerIntent): Game {
  return { ...game, state: send({ state: game.state, steps: [] }, intent, game.ctx).state };
}
export function go(game: Game, stop: (state: ScenarioState) => boolean, pick: Pick = first): Game {
  return { ...game, state: drive(game, { state: game.state, steps: [] }, stop, pick).state };
}
export function at(game: Game, phase: ScenePhase): Game {
  return { ...game, state: { ...game.state, ...opening(phase) } };
}
/** The round ends: from the players' attacks, which they decline, through the refresh phase and the end of the round. */
export function endRound(game: Game, pick: Pick = first): Game {
  const from = at(game, "PlayerAttacks");
  return go(from, (state) => state.round > from.state.round && state.window?.kind !== "choose", pick);
}
/** Every attack is taken: undefended on the first hero of the defending player, or by the `defender` when it may. Stops at `stop`. */
export function battle(game: Game, stop: (state: ScenarioState) => boolean, options: { defender?: string; pick?: Pick } = {}): Game {
  return { ...game, state: fight(game, { state: game.state, steps: [] }, stop, { ...(options.defender ? { defender: options.defender } : {}), ...(options.pick ? { choose: options.pick } : {}) }).state };
}
/** The card is revealed from the encounter deck by the first player and its effect answered. */
export function reveal(game: Game, code: string, pick: Pick = first): Game {
  const steps: never[] = [];
  const shown = revealFromTop(game.state, game.ctx, code, steps);
  return { ...game, state: finish({ state: shown.state, steps }, game.ctx, pick).state };
}
