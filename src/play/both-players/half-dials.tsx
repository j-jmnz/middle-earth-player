// The two threat dials of the table that shows both players (docs/design-system-table.md, Both players): each in the top left corner of its player's half, over the canvas, with the same marks as in the top bar. A tap
// opens the threat panel: there is no other player to look over at.
import { useState } from "react";
import { View } from "react-native";
import Animated, { useAnimatedReaction, useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useStore } from "zustand";

import { ThreatRing } from "../chrome/table-chrome.tsx";
import { halfDials } from "../layout/halves.ts";
import { revealVeilStore } from "../motion/reveal-veil.ts";
import type { HeldDial } from "../readouts/widgets.ts";
import type { seatMarks } from "../readouts/scenario-dials.ts";
import type { SeatThreat } from "../store/selectors.ts";
import { useUiScale } from "../../ui/ui-scale.ts";
import { useWords } from "../../ui/words/index.ts";

const NO_TICKS: readonly number[] = [];
// How far the ring stands inside its place (Medium's points): the same with a mark beside the ring and without one.
const RING_IN = 2;
// The dials are gone at this darkness of the veil.
const GONE_AT = 0.2;

export type DialReads = { threats: readonly SeatThreat[]; ticks: readonly (readonly number[])[]; limits: readonly (number | undefined)[]; held: readonly HeldDial[]; hands: ReturnType<typeof seatMarks> };

type DialsProps = { reads: DialReads; asked: number | null; width: number; height: number; onThreat: (seat: number) => void };

/** The dials, which stand aside while a revealed card is shown large: the canvas draws it over the middle of the table, under these views. */
export function HalfDials(props: DialsProps) {
  const veil = useStore(revealVeilStore, (state) => state.veil);
  return veil ? <VeiledDials {...props} veil={veil} /> : <Dials {...props} />;
}

function VeiledDials({ veil, ...props }: DialsProps & { veil: SharedValue<number> }) {
  const [covered, setCovered] = useState(false);
  const style = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - veil.get() / GONE_AT) }));
  useAnimatedReaction(
    () => veil.get() > 0,
    (now, before) => {
      if (now !== before) scheduleOnRN(setCovered, now);
    },
  );
  return (
    <Animated.View pointerEvents={covered ? "none" : "box-none"} style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, style]}>
      <Dials {...props} />
    </Animated.View>
  );
}

/** `asked`: the seat the engine asks, which wears the gold mark; null when the game is over. */
function Dials({ reads, asked, width, height, onThreat }: DialsProps) {
  const s = useUiScale();
  const w = useWords();
  const places = halfDials(width, height, s);
  return (
    <>
      {reads.threats.map((threat, at) => {
        const place = places[at];
        if (!place) return null;
        const { seat } = threat;
        const limit = reads.limits[at];
        const holding = reads.held.find((entry) => entry.seat === seat);
        const hand = reads.hands.find((entry) => entry.seat === seat);
        return (
          <View key={seat} pointerEvents="box-none" style={{ position: "absolute", left: place.x + RING_IN * s, top: place.y, alignItems: "flex-start" }}>
            <ThreatRing
              threat={threat}
              label={hand?.label ?? `P${seat + 1}`}
              accessibilityName={`${w.seatLabel({ player: seat + 1 })} threat`}
              spokenWord="Threat"
              voiced
              limit={limit}
              eliminates={limit != null}
              limitWords={limit != null ? `a player is eliminated at ${limit}` : undefined}
              role={seat === asked ? "acting" : null}
              compact
              captioned
              brief
              ticks={reads.ticks[at] ?? NO_TICKS}
              ring={holding?.words ?? null}
              ringMark={holding?.mark}
              warn={hand?.warn}
              note={hand?.note}
              short={hand?.short}
              captionDanger={hand?.captionDanger === true}
              notch={hand?.notch}
              onPress={() => onThreat(seat)}
            />
          </View>
        );
      })}
    </>
  );
}
