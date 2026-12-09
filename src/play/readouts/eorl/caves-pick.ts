// How the Caves Map picks while a question is open (docs/design-system-table.md, The Glittering Caves' table pieces): which tiles the question offers, and which of its options a tap on them answers. A cave question (a move's destination, Helm's move,
// the progress and the swap of Twisting Paths) has one option for each cave, named by the cave's card id; the Setup's swap has an option for each pair, `swap:<first>:<second>`, and one to pass. The engine asked the question and built every option;
// nothing here adds or removes one, and the answer a tap sends is the option's own id. Pure, so a test reads it.

/** The tiles a question offers: `cave`, a tile for an option; `pair`, a tile for each cave in a swap, with the option for each two caves next to each other and the option that passes. */
export type CavesPick = { kind: "cave"; options: ReadonlyMap<string, string> } | { kind: "pair"; pairs: ReadonlyMap<string, ReadonlyMap<string, string>>; pass: string | null };

/** The option ids of a pick sheet against the cave ids of the map, or null when the question offers no cave (a discard, a player to attack). */
export function cavesPick(optionIds: readonly string[], cells: readonly string[]): CavesPick | null {
  const known = new Set(cells);
  const swaps = optionIds.flatMap((id) => {
    const [kind, first = "", second = ""] = id.split(":");
    return kind === "swap" && known.has(first) && known.has(second) ? [{ id, first, second }] : [];
  });
  if (swaps.length > 0) {
    const pairs = new Map<string, Map<string, string>>();
    for (const { id, first, second } of swaps) {
      pairs.set(first, new Map([...(pairs.get(first) ?? []), [second, id]]));
      pairs.set(second, new Map([...(pairs.get(second) ?? []), [first, id]]));
    }
    return { kind: "pair", pairs, pass: optionIds.find((id) => id === "pass") ?? null };
  }
  const options = new Map(optionIds.filter((id) => known.has(id)).map((id) => [id, id] as const));
  return options.size > 0 ? { kind: "cave", options } : null;
}

/** The two caves of a picked swap option, or none. */
export function pickedPair(optionIds: readonly string[]): readonly string[] {
  const swap = optionIds.find((id) => id.startsWith("swap:"));
  return swap ? swap.split(":").slice(1) : [];
}
