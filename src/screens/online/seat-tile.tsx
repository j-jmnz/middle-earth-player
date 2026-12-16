// One seat of the waiting room (docs/design-system.md, Online play): the player's name (another player's is a PlayerName control), the heroes as a trio, the starting threat and one line for the seat's state, or the free seat's
// placeholder. The seat's own marks (You, Host) sit on the name's line.
import { View } from "react-native";

import type { SeatLine } from "../../campaign/online";
import { HeroTrio } from "../art/hero-trio";
import type { HeroFace } from "../art/hero-tile";
import { Label, TextButton } from "../kit/chrome";
import { rowSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { PlayerName } from "./player-name";
import { FREE_SEAT, HOST_MARK, SHOW_DECK, YOU_MARK, showDeckHint, seatState, threatLine } from "./words";

/** `onShowDeck` is given for the other player's seat at an Open hands table once their deck is in: a button that opens the deck sheet. */
export function SeatTile({ line, index, heroes, onShowDeck }: { line: SeatLine | null; index: 0 | 1; heroes: readonly HeroFace[]; onShowDeck?: () => void }) {
  const t = useTableTokens();
  if (line === null) {
    return (
      <View testID={`online-seat-${index}`} className="min-h-[64px] justify-center rounded-item border border-dashed border-faint px-3 py-3">
        <Label tone="muted" testID={`online-seat-${index}-free`}>
          {FREE_SEAT}
        </Label>
      </View>
    );
  }
  const marks = [line.you ? YOU_MARK : null, index === 0 ? HOST_MARK : null].filter((mark): mark is string => mark !== null).join(" · ");
  return (
    <View testID={`online-seat-${index}`} className="min-h-[64px] flex-row items-center gap-3 rounded-item px-3 py-3" style={rowSurface(false, t)}>
      <HeroTrio heroes={heroes} placeholder />
      <View className="min-w-0 flex-1 gap-0.5">
        {line.you ? (
          <Text numberOfLines={1} testID={`online-seat-${index}-name`} className="font-display text-heading text-bone">
            {line.name}
          </Text>
        ) : (
          <PlayerName name={line.name} publicId={line.publicId} testID={`online-seat-${index}-name`} />
        )}
        <Label tone="muted">{marks}</Label>
        {line.face ? <Label tone="muted">{threatLine(line.face.threat)}</Label> : null}
        {onShowDeck ? (
          <View className="items-start">
            <TextButton testID={`online-seat-${index}-show-deck`} label={SHOW_DECK} accessibilityHint={showDeckHint(line.name)} tone="accent" onPress={onShowDeck} />
          </View>
        ) : null}
      </View>
      <Label tone={line.ready ? "bone" : "muted"} testID={`online-seat-${index}-state`}>
        {seatState(line)}
      </Label>
    </View>
  );
}
