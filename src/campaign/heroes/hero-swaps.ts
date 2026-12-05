// A hero a seat plays in place of one its saved deck holds, for this campaign only (docs/brief.md, Campaign). Rules: ltp.fellowship-of-heroes,
// rr.fellowship-of-heroes: a fallen hero's controller may choose a new hero, and a player may trade 1 living hero for one with a different name.
// The swap changes the briefing's loadout, never the saved deck; the checklist (src/campaign/checklist.ts) counts the change and its +1 penalty as before.

export type HeroSwap = { seat: number; out: string; in: string };

// The swaps of one seat as a map from the hero left out to the hero played.
function seatSwaps(swaps: readonly HeroSwap[] | undefined, seat: number): Map<string, string> {
  return new Map((swaps ?? []).filter((swap) => swap.seat === seat).map((swap) => [swap.out, swap.in] as const));
}

/**
 * The heroes a seat plays from its deck's heroes: each one swapped out is replaced by its swap, and a swap-in that was itself swapped later (a
 * replacement that fell in turn) follows on. A loop stops at the hero it came back to.
 */
export function swappedHeroes(heroes: readonly string[], swaps: readonly HeroSwap[] | undefined, seat: number): string[] {
  const mine = seatSwaps(swaps, seat);
  if (mine.size === 0) return [...heroes];
  return heroes.map((code) => {
    let at = code;
    const seen = new Set([at]);
    for (let next = mine.get(at); next != null && !seen.has(next); next = mine.get(at)) {
      seen.add(next);
      at = next;
    }
    return at;
  });
}

/** The swaps with `out` played as `in` for the seat: an earlier swap of the same hero is replaced, and a swap back to the hero it replaced removes that one. */
export function withSwap(swaps: readonly HeroSwap[] | undefined, swap: HeroSwap): HeroSwap[] {
  const kept = (swaps ?? []).filter((item) => !(item.seat === swap.seat && item.out === swap.out));
  const back = kept.findIndex((item) => item.seat === swap.seat && item.in === swap.out && item.out === swap.in);
  if (back >= 0) return kept.filter((_, index) => index !== back);
  return swap.in === swap.out ? kept : [...kept, swap];
}

/** The swaps without the one that brought `played` into the seat: its tile's ✕ in the briefing. */
export function withoutSwap(swaps: readonly HeroSwap[] | undefined, seat: number, played: string): HeroSwap[] {
  return (swaps ?? []).filter((item) => !(item.seat === seat && item.in === played));
}

/** The hero a played hero stands in for, or null when the deck holds it. */
export function swappedFor(swaps: readonly HeroSwap[] | undefined, seat: number, played: string): string | null {
  return (swaps ?? []).find((item) => item.seat === seat && item.in === played)?.out ?? null;
}

export type SwapCandidate = { code: string; name: string; sphereCode: string | null };

export type SwapTable = {
  // The hero being replaced.
  out: string;
  // The heroes each seat plays now, by seat (after its swaps); the chosen seat's list holds `out`.
  parties: readonly (readonly string[])[];
  seat: number;
  // Every hero the log lists as fallen, any seat (a fallen hero "cannot be used by any player").
  fallen: readonly string[];
  nameOf: (code: string) => string;
};

/**
 * Why a hero cannot replace `out`, or null when it can. A fallen hero's name cannot be used again; a unique title is held once at the table;
 * a trade is for a hero with a different name; and the saga spheres have slots of their own (the Ring-bearer, the Hobbit box's Bilbo).
 */
export function swapBar(hero: SwapCandidate, table: SwapTable): string | null {
  if (hero.code === table.out) return "The hero you replace";
  if (hero.sphereCode === "fellowship") return "Fellowship heroes take the Ring-bearer's place only";
  if (hero.sphereCode === "baggins") return "Only in its Hobbit box";
  const fallenNames = new Set(table.fallen.map(table.nameOf));
  if (fallenNames.has(hero.name)) return "Fell in this campaign";
  if (table.nameOf(table.out) === hero.name) return "Same name as the hero you replace";
  for (const [index, party] of table.parties.entries()) {
    if (party.some((code) => code !== table.out && table.nameOf(code) === hero.name)) return index === table.seat || table.parties.length === 1 ? "Already in the party" : `Seat ${index + 1} plays this hero`;
  }
  return null;
}
