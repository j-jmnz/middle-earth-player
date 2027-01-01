// Why a hero of the hero list cannot be traded in (docs/design-system.md, Briefing), by the English titles the rule compares, whatever language the list shows.
import { swapBar, type SwapCandidate, type SwapTable } from "../../campaign/heroes/hero-swaps.ts";

export function heroBar(hero: SwapCandidate, byCode: ReadonlyMap<string, { name: string }>, table: Omit<SwapTable, "nameOf">): string | null {
  return swapBar(hero, { ...table, nameOf: (code) => byCode.get(code)?.name ?? code });
}
