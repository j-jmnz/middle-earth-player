// What a game dealt from a progression brings, for the run that records it (docs/brief.md, Progression). Pure.
import { loadoutOf, type LoadoutInput } from "../briefing.ts";
import { broughtBy } from "./pool.ts";

/** For each seat, the codes the game brought: its heroes, its deck with the cards set aside from its side deck, and its loot (`broughtBy`). The run keeps their packs, so the judge holds the same cards the deal held. */
export function broughtCodes(input: LoadoutInput): string[][] {
  return loadoutOf(input).map((seat) => {
    const brought = broughtBy(seat);
    return [...brought.heroes, ...brought.cards];
  });
}
