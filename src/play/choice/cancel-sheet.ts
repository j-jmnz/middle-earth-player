// Rules: rr.cancel (data/rules/entries.json); ledger lines 141077:A:2, 131051:A:2, 131054:A:2.
//
// The sheet of a paid cancel: an encounter card's own effect the first player may cancel by spending resources ("The first player may spend 1 Fellowship
// resource to cancel this effect", Gildor Inglorion; the Baggins Shadow effects of We Must Away, Ere Break of Day). The cancel is the one filled button and says
// what it costs; Pass says that the effect resolves, so the choice cannot read as "use the Forced effect". The words say "prevent", not "cancel": the pay step's
// Cancel button only closes the step, and the two must not read alike (user request, 2026-11-30).
import type { Effect } from "../../catalog/boundary.ts";
import type { ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
import { effectById } from "../../rules/windows/listen.ts";
import { topFrame } from "../../rules/windows/windows.ts";
import { step } from "./sheet-parts.ts";
import { TIMING_WORDS, type SheetNames, type TriggerOption, type TriggerSheet } from "./sheet-types.ts";

const SPHERE_WORDS: Readonly<Record<string, string>> = { leadership: "Leadership", tactics: "Tactics", spirit: "Spirit", lore: "Lore", fellowship: "Fellowship", baggins: "Baggins" };

/** "1 Fellowship resource", "2 Baggins resources", "1 resource" for a cost any pool pays. */
export function cancelCost(amount: number, sphere: string | null): string {
  const word = sphere ? SPHERE_WORDS[sphere] : undefined;
  return `${amount} ${word ? `${word} ` : ""}resource${amount === 1 ? "" : "s"}`;
}

// The step the effect resolves in: a Forced effect at the end of the round has no framework step of its own to name.
function stepOf(game: ScenarioState, effect: Effect | undefined): string {
  return effect?.trigger === "endOfRound" ? "End of round" : step(game);
}

/** The cancel offer: the card's row is the cancel itself, picked, with its cost on the button's line; Pass lets the effect resolve. */
export function cancelSheet(game: ScenarioState, ctx: ReduceContext, options: readonly TriggerOption[], names: SheetNames): TriggerSheet {
  const frame = topFrame(game);
  const data = frame?.data;
  const effect = data?.kind === "effect" ? effectById(ctx, data.effectId) : undefined;
  const cost = data?.kind === "effect" && data.cancel ? cancelCost(data.cancel.amount, data.cancel.sphere) : "resources";
  const timing = effect ? TIMING_WORDS[effect.timing] : "";
  const header = effect ? TIMING_WORDS[effect.timing] : "Forced";
  const rows = options.map((item): TriggerOption => ({ ...item, label: `Prevent it: spend ${cost}`, timing: header, cancels: true }));
  const about = frame?.cardId ?? null;
  return {
    kind: "trigger",
    key: `cancelOffer:${frame?.id ?? ""}:${rows.length}`,
    step: stepOf(game, effect),
    title: about ? names.card(about) : header,
    sourceId: about,
    timing: header,
    note: `Spend ${cost} to prevent this ${timing} effect. If you pass, it resolves.`,
    hide: null,
    options: rows,
    pass: "Let it resolve",
    passCaution: "Tap again: the effect resolves",
    ...(rows.length === 1 && rows[0] ? { preselect: rows[0].id } : {}),
  };
}

