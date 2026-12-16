// The colours of the other player's marks (docs/design-system-table.md, Live signals; Settings, Online play, Colour of their marks): the ring and the ghost's edge take the sphere's own colour of the theme, and a chip's fill is
// that colour where the night ink reads on it at 4.5:1 or more, else a darker shade of it (Rivendell's green, gold, red and purple). Blue is the default and keeps `spirit` and `spiritInk`. Pure.
import type { TableTokens } from "../../../ui/tokens";
import type { MarkColorOption } from "../../../ui/table-settings";

export type MarkColors = { ring: string; fill: string; ink: string };

// The theme token each choice takes its ring from, and the token its chip's fill starts from.
const RING: Readonly<Record<MarkColorOption, "spirit" | "lore" | "fellowship" | "tactics" | "leadership">> = { blue: "spirit", green: "lore", gold: "fellowship", red: "tactics", purple: "leadership" };
const FILL: Readonly<Record<MarkColorOption, "spiritInk" | "lore" | "fellowship" | "tactics" | "leadership">> = { blue: "spiritInk", green: "lore", gold: "fellowship", red: "tactics", purple: "leadership" };
// Rivendell's chip fills where its sphere colour is too pale under the night ink (mark-colors.test.ts holds 4.5:1).
const LIGHT_FILL: Partial<Record<MarkColorOption, string>> = { green: "#386A14", gold: "#6B4E1C", red: "#A82432", purple: "#843B70" };

/** The ring, the chip's fill and the chip's ink of the other player's marks, for the theme's tokens (`light`: the Rivendell theme). */
export function markColors(t: TableTokens, option: MarkColorOption, light: boolean): MarkColors {
  const fill = (light ? LIGHT_FILL[option] : undefined) ?? t[FILL[option]];
  return { ring: t[RING[option]], fill, ink: t.night };
}
