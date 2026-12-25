// The card screen's line of copies: how many the game it was opened from holds. The table counts them (src/play/store/deck-contents.ts, cardCopies) and hands them over in the route's
// parameters; a card opened from anywhere else has none, and no line.
import type { Words } from "../../ui/words";
import { routeCode } from "../nav/route-code";

type Param = string | string[] | undefined;

export function copiesLine(params: { copies?: Param; copiesIn?: Param }, w: Words): string | null {
  const said = routeCode(params.copies);
  if (said == null || !/^[1-9]\d{0,2}$/.test(said)) return null;
  const count = Number(said);
  const deck = routeCode(params.copiesIn);
  if (deck === "encounterDeck") return w.plCopiesInScenario({ count });
  return deck === "deck" ? w.plCopiesInDeck({ count }) : null;
}
