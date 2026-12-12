// The boons of the Campaign Pool each seat may leave out of its deck this scenario (ltp.campaign-pool: a boon with a player card back "may be
// added to a player's deck"). One switch for each seat's boon, on while the boon goes into that deck (docs/design-system.md, Briefing).
import { View } from "react-native";

import type { OptionalBoon } from "../../campaign/pool-cards/boon-choices";
import { Label, Section, ToggleChip } from "../kit/chrome";

export function PoolBoons({ boons, leftOut, seatCount, nameOf, onToggle }: { boons: readonly OptionalBoon[]; leftOut: readonly string[]; seatCount: number; nameOf: (code: string) => string; onToggle: (key: string) => void }) {
  if (boons.length === 0) return null;
  return (
    <View testID="briefing-boons" className="mt-5">
      <Section title="Boons in your deck" />
      <Label tone="muted" className="mb-2">
        Boons from the Campaign Pool are optional. Turn one off to leave it out of that deck for this scenario.
      </Label>
      <View className="flex-row flex-wrap gap-2">
        {boons.map((boon) => {
          const label = seatCount > 1 ? `Seat ${boon.seat + 1}: ${nameOf(boon.code)}` : nameOf(boon.code);
          return <ToggleChip key={boon.key} testID={`briefing-boon-${boon.key}`} label={label} selected={!leftOut.includes(boon.key)} asSwitch accessibilityLabel={`${label} in the deck`} onPress={() => onToggle(boon.key)} />;
        })}
      </View>
    </View>
  );
}
