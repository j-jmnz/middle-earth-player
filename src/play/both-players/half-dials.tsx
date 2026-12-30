// The two threat dials of the table that shows both players (docs/design-system-table.md, Both players): each in the top left corner of its player's half, over the canvas, with the same marks as in the top bar. A tap
// opens the threat panel: there is no other player to look over at.
import { View } from "react-native";

import { ThreatRing } from "../chrome/table-chrome.tsx";
import { halfDials } from "../layout/halves.ts";
import type { HeldDial } from "../readouts/widgets.ts";
import type { seatMarks } from "../readouts/scenario-dials.ts";
import type { SeatThreat } from "../store/selectors.ts";
import { useUiScale } from "../../ui/ui-scale.ts";
import { useWords } from "../../ui/words/index.ts";

const NO_TICKS: readonly number[] = [];

export type DialReads = { threats: readonly SeatThreat[]; ticks: readonly (readonly number[])[]; limits: readonly (number | undefined)[]; held: readonly HeldDial[]; hands: ReturnType<typeof seatMarks> };

/** `asked`: the seat the engine asks, which wears the gold mark; null when the game is over. */
export function HalfDials({ reads, asked, width, height, onThreat }: { reads: DialReads; asked: number | null; width: number; height: number; onThreat: (seat: number) => void }) {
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
          <View key={seat} pointerEvents="box-none" style={{ position: "absolute", left: place.x, top: place.y, width: place.w, alignItems: "center" }}>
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
