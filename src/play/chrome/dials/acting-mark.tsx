// The mark of the seat that acts (docs/design-system-table.md, Top bar, Two seats): a gold ring just outside its threat dial and its label on a filled gold pill. The ring is a colour and the pill is a shape, so the mark reads without the colour,
// and both stay for as long as the seat is the one asked: a player who comes back to the table sees whose turn it is. The dial's spoken name says "acting" (dialSpeech, store/peek.ts), so neither says anything here.
import type { ReactNode } from "react";
import { View } from "react-native";

import { withAlphaHex } from "../../../ui/tokens.ts";
import { ACTING_RING, actingPill } from "../top-bar-layout.ts";

/** The ring round the dial's disc, with a soft glow of its own gold. `gold` is the `turn` token and `s` the dial's scale. */
export function ActingRing({ gold, s, testID }: { gold: string; s: number; testID?: string }) {
  const out = -ACTING_RING.out * s;
  return <View testID={testID} pointerEvents="none" style={{ position: "absolute", top: out, left: out, right: out, bottom: out, borderRadius: 999, borderWidth: ACTING_RING.stroke * s, borderColor: gold, boxShadow: `0 0 ${ACTING_RING.glow * s}px ${withAlphaHex(gold, 0.5)}` }} />;
}

/** The pill behind the label beside the dial. It takes the room of the label alone (`actingPill`), so no dial moves as the turn passes. `beside` is true while a mark (the One Ring, a hero) stands after the label. */
export function ActingPill({ gold, s, beside, testID, children }: { gold: string; s: number; beside: boolean; testID?: string; children: ReactNode }) {
  const pill = actingPill(beside);
  return (
    <View testID={testID} style={{ borderRadius: 999, backgroundColor: gold, paddingLeft: pill.padLeft * s, paddingRight: pill.padRight * s, marginLeft: -pill.overLeft * s, marginRight: -pill.overRight * s }}>
      {children}
    </View>
  );
}
