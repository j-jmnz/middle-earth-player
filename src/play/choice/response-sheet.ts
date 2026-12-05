// Rules: rr.response, rr.triggering-condition (data/rules/entries.json). The sheet of a Response window: the Responses the seat may use, the card they
// answer, the note, the armed Pass and a lone free Response picked. Pure, so a table test reads it.
import type { ScenarioState } from "../../rules/core/state.ts";
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import { topFrame } from "../../rules/windows/windows.ts";

import { fatePassCaution } from "../words/scenarios/fate.ts";
import { gundabadPassCaution } from "../words/scenarios/gundabad.ts";
import { lonePreselect } from "./pay.ts";
import { answeredCard, responseNote } from "./sheet-notes.ts";
import { step } from "./sheet-parts.ts";
import type { Sheet, SheetNames, TriggerOption } from "./sheet-types.ts";

/** The sheet of the open Response window, `options` being the Responses `triggerOptions` lists. */
export function responseSheet(game: ScenarioState, ctx: ReduceContext, options: readonly TriggerOption[], names: SheetNames): Sheet {
  const frame = topFrame(game);
  const data = frame?.data;
  const responses = data?.kind === "responses" ? data : null;
  const endOfRound = responses?.event.trigger === "endOfRound";
  // The end of the round has no card it is about: the one card whose Response is offered names the sheet (The Oath's tokens).
  const sole = endOfRound && options.length > 0 && options.every((item) => item.cardId === options[0]?.cardId) ? (options[0]?.cardId ?? null) : null;
  const about = sole ?? (responses ? answeredCard(responses.event, responses.offers, options) : (frame?.cardId ?? null));
  // A Response whose passing leaves the game unwinnable arms the Pass (words/scenarios/gundabad.ts).
  const cards = options.map((item) => item.cardId);
  const passCaution = responses ? (gundabadPassCaution(game, ctx, responses.event, cards) ?? fatePassCaution(game, ctx, responses.event, cards)) : null;
  const seat = game.window?.kind === "response" ? game.window.seat : game.activeSeat;
  return {
    kind: "trigger",
    key: `response:${frame?.id ?? ""}:${options.length}`,
    // The end of the round has no framework step of its own to name: the Response window says when it is.
    step: endOfRound ? "End of round" : step(game),
    title: about ? names.card(about) : "Response",
    sourceId: about,
    timing: "Response",
    note: responseNote(game, names, responses?.offers ?? [], options, ctx, responses?.event ?? null),
    hide: null,
    options: [...options],
    pass: "Pass",
    ...(passCaution ? { passCaution } : {}),
    ...lonePreselect(options, responses?.offers ?? [], seat),
  };
}
