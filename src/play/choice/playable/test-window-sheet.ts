// Rules: mec109.hide-tests, mec113.player-actions-during-fortitude-tests, sotm.escape-test, rr.action (data/rules/entries.json).
// The action window inside a Hide test, a Fortitude test, an escape test or a burgle attempt: what the test counts or reveals, the Actions in play that can be used
// and the cards the seat can play now (an event with an Action, Frodo's Intuition), and Continue. It is an action window, so the table veils nothing (highlight-of.ts).
import type { LegalIntent, ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";
import { effectsOf } from "../../../rules/windows/listen.ts";
import { topFrame } from "../../../rules/windows/windows.ts";
import { listWords, wordsNow, type Words } from "../../../ui/words/index.ts";

import { fortitudeCountNote, fortitudePassCaution } from "../../readouts/fortitude.ts";
import { burgleWindowNote } from "../../words/scenarios/the-hobbit/burgle.ts";
import { escapeCountNote, escapePassCaution } from "../escape-notes.ts";
import { offeredPlays } from "./hand-plays.ts";
import { hideNumbers } from "../sheet-notes.ts";
import { option, step } from "../sheet-parts.ts";
import type { SheetNames, TriggerSheet } from "../sheet-types.ts";
import { triggerOptions } from "../sheets.ts";

export function testWindowSheet(game: ScenarioState, ctx: ReduceContext, legal: readonly LegalIntent[], names: SheetNames, w: Words = wordsNow()): TriggerSheet {
  const frame = topFrame(game);
  const hide = game.widgets.hide && frame?.data.kind === "hide" ? hideNumbers(game, ctx, frame) : null;
  // A Fortitude test's action window: the Willpower against the icons counted, the cards discarded and the icons ignored.
  const fortitude = frame?.data.kind === "fortitude" ? fortitudeCountNote(game, ctx, names.card) : null;
  // While the count fails, Continue says so and what it costs, as the other sheets that can lose something do.
  const fortitudeCaution = fortitude ? fortitudePassCaution(game, ctx) : null;
  // An escape test's action window: the stat committed against the cards dealt after it.
  const escape = frame?.data.kind === "escape" ? escapeCountNote(game, ctx) : null;
  const escapeCaution = escape ? escapePassCaution(game) : null;
  // A burgle attempt's action window: the card revealed from the first player's deck, what step 3 asks and the Action that takes the card.
  const burgle = frame?.data.kind === "burgle" ? burgleWindowNote(game, ctx, { card: names.card, code: (code) => ctx.cards.get(code)?.name ?? code }) : null;
  const source = frame?.cardId ?? null;
  // The Read button of a burgle window opens the revealed card (the card the discards must match) first, then the card that makes the attempt, which the title names.
  const revealed = frame?.data.kind === "burgle" ? frame.data.revealedId : null;
  const { plays, unpaid } = offeredPlays(game, ctx, legal);
  const options = triggerOptions(game, ctx, legal, names);
  // What a tap does, and what a screen reader hears in its place, as in the ordinary action window (bar-sheets.ts).
  const howTo = plays.length + options.length > 0 ? w.chTapUse : null;
  const reader = [plays.length > 0 ? w.chReaderPlays : null, options.length > 0 ? w.chReaderUses : null];
  const fromPile = plays.filter((id) => game.cards[id]?.zone === "discard");
  const pileNote = fromPile.length > 0 ? w.chPileNote({ names: listWords([...new Set(fromPile.map((id) => names.card(id)))], "or", w) }) : null;
  const counted = hide ? `Hide ${hide.x}: willpower ${hide.willpower} against threat ${hide.threat}.` : (fortitude ?? escape ?? burgle ?? "You can use Actions before this resolves.");
  const noted = (parts: readonly (string | null)[]) => parts.filter((part) => part != null).join(" ");
  return {
    kind: "trigger",
    key: `frameAction:${frame?.id ?? ""}:${frame?.step ?? 0}`,
    step: hide ? "Hide test" : fortitude ? "Fortitude test" : escape ? "Escape test" : burgle ? "Burgle attempt" : step(game),
    title: source ? names.card(source) : "Action window",
    sourceId: revealed ?? source,
    ...(revealed && source ? { about: [revealed, source] } : {}),
    timing: "Action",
    // The readout beside the sheet shows a Hide test's numbers too, so what to tap comes before them on a short screen.
    note: noted(hide ? [howTo, pileNote, counted] : [counted, howTo, pileNote]),
    howTo,
    readerNote: noted([counted, ...reader, pileNote]),
    options,
    plays: plays.map((id) => {
      const { label, ...row } = option(game, names, id);
      const line = effectsOf(ctx, game.cards[id]?.code ?? "").find((effect) => effect.timing === "action")?.lines[0];
      const text = line ? names.line(line) : null;
      return { ...row, label: `${label} \u00b7 ${w.dockPlay}`, ...(text ? { detail: text } : {}) };
    }),
    unpaid,
    pass: "Continue",
    ...(fortitudeCaution ? { passCaution: fortitudeCaution } : escapeCaution ? { passCaution: escapeCaution } : {}),
  };
}
