// One seat of the waiting room (docs/design-system.md, Online play): a tile with the heroes as a trio, the player's name (another player's is a PlayerName control), the seat's marks (You, Host), the starting threat and
// the seat's state as a chip, or the free seat's dashed placeholder. Two tiles sit side by side, or one over the other at a large text size (`waiting/layout.ts`).
import { View } from "react-native";

import type { SeatLine } from "../../campaign/online";
import { HeroTrio } from "../art/hero-trio";
import type { HeroFace } from "../art/hero-tile";
import { Chip, Label, TextButton } from "../kit/chrome";
import { rowSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { touch, useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { PlayerName } from "./player-name";
import { joinMarks } from "./waiting/words";
import { showDeckHint, seatState, threatLine } from "./words";
import { useWords } from "../../ui/words";

/** `onShowDeck` is given for the other player's seat at an Open hands table once their deck is in: a button that opens the deck sheet. */
export function SeatTile({ line, index, heroes, onShowDeck }: { line: SeatLine | null; index: 0 | 1; heroes: readonly HeroFace[]; onShowDeck?: () => void }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  if (line === null) {
    return (
      <View testID={`online-seat-${index}`} className="min-h-[64px] flex-1 justify-center rounded-item border border-dashed border-faint px-3 py-3">
        <Label tone="muted" testID={`online-seat-${index}-free`}>
          {w.onNoOther}
        </Label>
      </View>
    );
  }
  const marks = joinMarks([line.you ? w.onYouMark : null, index === 0 ? w.onHostMark : null].filter((mark): mark is string => mark !== null), w);
  return (
    <View testID={`online-seat-${index}`} className="min-h-[64px] flex-1 gap-2 rounded-item px-3 py-3" style={rowSurface(false, t)}>
      <HeroTrio heroes={heroes} placeholder />
      <View className="min-w-0 gap-0.5">
        {line.you ? (
          // As tall as the other player's name button (`PlayerName`, 44 pt), so the lines under it line up across the two tiles.
          <View className="justify-center" style={{ minHeight: touch(s, 44) }}>
            <Text numberOfLines={1} testID={`online-seat-${index}-name`} className="font-display text-heading text-bone">
              {line.name}
            </Text>
          </View>
        ) : (
          <PlayerName name={line.name} publicId={line.publicId} testID={`online-seat-${index}-name`} />
        )}
        {/* The other player has no mark: a no-break space keeps the line's height, so Threat and the state line up with the tile beside it. */}
        <Label tone="muted">{marks === "" ? "\u00A0" : marks}</Label>
        {line.face ? <Label tone="muted">{threatLine(line.face.threat, w)}</Label> : null}
      </View>
      <View className="mt-auto items-start">
        <Chip label={seatState(line, w)} tone={line.ready ? "ok" : "neutral"} testID={`online-seat-${index}-state`} />
      </View>
      {onShowDeck ? (
        <View className="items-start">
          <TextButton testID={`online-seat-${index}-show-deck`} label={w.onShowDeck} accessibilityHint={showDeckHint(line.name, w)} tone="accent" onPress={onShowDeck} />
        </View>
      ) : null}
    </View>
  );
}
