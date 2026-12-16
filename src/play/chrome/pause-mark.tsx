// A pause step's round mark (docs/design-system-table.md, Pauses and Always use), shared by the Pauses panel's steps and its Hold each card row:
// lit silver with two bars where the table pauses (the settings' own highlight, a switch that is on), a hollow ring where it passes, a dim silver
// with a lock where it always asks. Space presses a mark's switch as Enter does.
import { View } from "react-native";

import { LockMark, PauseMark } from "../../ui/pauses/marks.tsx";
import { selectedRingOf } from "../../ui/surfaces.ts";
import { useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";

/** A mark's size inside its 44 pt target, in Medium's points. */
export const MARK = 34;

/** The fill of a mark that pauses: a switch's lit track. */
export function onFill(t: ReturnType<typeof useTableTokens>) {
  return { backgroundColor: t.accent, backgroundImage: `linear-gradient(180deg, ${t.depth === "light" ? t.primaryTop : t.accentHigh} 0%, ${t.accentDeep} 100%)` };
}

/** Space presses a switch as Enter does: a switch on the web presses on Enter only. */
export function spaceTaps(event: { nativeEvent: { key: string }; preventDefault: () => void }, tap: () => void): void {
  if (event.nativeEvent.key !== " ") return;
  event.preventDefault();
  tap();
}

/** The round mark: `lit` where the table pauses, `locked` where it always asks, `now` with the ring of the step the game is at; `focus` is its switch's focus ring. */
export function RoundMark({ lit, locked, now, focus }: { lit: boolean; locked?: boolean; now?: boolean; focus?: object }) {
  const t = useTableTokens();
  const s = useUiScale();
  const on = locked === true || lit;
  // A pause wears the settings' own highlight, the lit silver of a switch that is on (setting-switch.tsx), never the dock's gold; a locked step is the quieter silver line.
  const fill = locked === true ? { backgroundColor: t.accentLine } : lit ? onFill(t) : { backgroundColor: "transparent" };
  return (
    <View
      style={{ width: MARK * s, height: MARK * s, borderRadius: (MARK / 2) * s, alignItems: "center", justifyContent: "center", ...fill, borderWidth: on ? 0 : 2 * s, borderColor: t.muted, ...(now === true ? { boxShadow: selectedRingOf(t, 2) } : {}), ...focus }}
    >
      {locked === true ? <LockMark color={t.bone} /> : lit ? <PauseMark color={t.onAccent} /> : null}
    </View>
  );
}
