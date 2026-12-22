// The pieces The Mirror of Galadriel adds (src/catalog/families/alep-standalone/mirror.ts) that a line's words do not follow from: the wave decks its module objectives build, and the samples read-fields.test.ts checks them with.
import { str, type Ctx, type Obj } from "../kit.ts";

type Made = { text: string; read: readonly string[] };

// "3 x Forest Spider, 1 x Ungoliant's Spawn": each card once, with how many copies, in the order the record names them.
function copies(codes: unknown, ctx: Ctx): string {
  const counts = new Map<string, number>();
  for (const code of Array.isArray(codes) ? codes.map(String) : []) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts].map(([code, count]) => `${count} x ${ctx.nameOf?.(code) ?? `card ${code}`}`).join(", ");
}

export const MIRROR_TEMPLATES: Readonly<Record<string, (i: Obj, ctx: Ctx) => Made>> = {
  BuildWaveDeck: (i, ctx) => {
    const under = i.bottom ? `; then put ${copies(i.bottom, ctx)} under that deck` : "";
    const aside = i.aside ? `; set aside ${copies(i.aside, ctx)}` : "";
    return { text: `shuffle these cards, from outside the game, into a facedown Wave ${str(i.wave).replace("wave", "")} deck: ${copies(i.codes, ctx)}${under}${aside}; set this card aside and flip it to side B`, read: ["wave", "codes", "bottom", "aside"] };
  },
};

export const MIRROR_SAMPLES: Readonly<Record<string, readonly Obj[]>> = {
  BuildWaveDeck: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["01089", "01089"], bottom: ["01090"], aside: ["01091"] }, { verb: "BuildWaveDeck", wave: "wave2", codes: ["307040"] }],
};
