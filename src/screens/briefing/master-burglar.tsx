// Master Burglar on a seat's briefing (503071:A:2, docs/design-system.md, Briefing): "If you have won The Hobbit ALeP community scenario with 10 or more boons in play, you may
// attach this card from your collection to an eligible printed hero when you put your starting heroes into play." A win can happen outside this app, so the player states it with one
// switch, then picks the hero. The seat keeps the hero's code (BriefingSeat `masterBurglar`); off keeps nothing.
import { View } from "react-native";

import { useWords } from "../../ui/words";
import { Label, ToggleChip } from "../kit/chrome";

export type MasterBurglarChoice = {
  // The starting heroes the card may go on (campaign/loadout.ts, masterBurglarHeroes).
  heroes: readonly string[];
  // The hero it goes on; null while the switch is off.
  value: string | null;
  onChange: (hero: string | null) => void;
};

export function MasterBurglar({ index, choice, nameOf }: { index: number; choice: MasterBurglarChoice; nameOf: (code: string) => string }) {
  const w = useWords();
  const { heroes, value, onChange } = choice;
  const first = heroes[0];
  return (
    <View testID={`briefing-burglar-${index}`} className="mt-4">
      <Label tone="muted">{w.burglarTitle}</Label>
      {first == null ? (
        <Label tone="muted" className="mt-1">
          {w.burglarNoHero}
        </Label>
      ) : (
        <>
          <View className="mt-1 flex-row flex-wrap">
            <ToggleChip testID={`briefing-burglar-won-${index}`} label={w.burglarWon} selected={value != null} asSwitch onPress={() => onChange(value == null ? first : null)} />
          </View>
          {value != null ? (
            <>
              <Label tone="muted" className="mt-1">
                {w.burglarNote}
              </Label>
              <Label tone="muted" className="mt-2">
                {w.burglarPick}
              </Label>
              <View className="flex-row flex-wrap gap-2">
                {heroes.map((code) => (
                  <ToggleChip key={code} testID={`briefing-burglar-hero-${index}-${code}`} label={nameOf(code)} selected={value === code} accessibilityLabel={w.a11yBurglarHero({ name: nameOf(code) })} onPress={() => onChange(code)} />
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
    </View>
  );
}
