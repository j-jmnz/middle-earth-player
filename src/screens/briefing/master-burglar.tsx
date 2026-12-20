// Master Burglar on a seat's briefing (503071:A:2, docs/design-system.md, Briefing): "If you have won The Hobbit ALeP community scenario with 10 or more boons in play, you may
// attach this card from your collection to an eligible printed hero when you put your starting heroes into play." A win can happen outside this app, so the player states it with one
// switch, then picks the hero. The seat keeps the hero's code (BriefingSeat `masterBurglar`); off keeps nothing.
import { eq } from "drizzle-orm";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, View } from "react-native";

import { MASTER_BURGLAR } from "../../campaign/loadout";
import { cards } from "../../catalog/schema";
import { touchSlop, useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { useDatabases } from "../data/databases";
import { Label, ToggleChip } from "../kit/chrome";
import { FanMadeMark } from "../kit/fan-made-parts";
import { CardThumb } from "./card-thumb";

export type MasterBurglarChoice = {
  // The starting heroes the card may go on (campaign/loadout.ts, masterBurglarHeroes).
  heroes: readonly string[];
  // The hero it goes on; null while the switch is off.
  value: string | null;
  onChange: (hero: string | null) => void;
};

// The title row: the card's thumbnail (a tap opens the card large, as a Setup choice row does), the title and the Fan-made mark, since the card is a fan-made one.
function BurglarTitle() {
  const w = useWords();
  const s = useUiScale();
  const router = useRouter();
  const { catalog } = useDatabases();
  const imagesrc = useMemo(() => catalog.select({ imagesrc: cards.imagesrc }).from(cards).where(eq(cards.code, MASTER_BURGLAR)).get()?.imagesrc ?? null, [catalog]);
  const slop = touchSlop(s, 32 * s);
  return (
    <View className="flex-row items-center" style={{ gap: 10 * s }}>
      <Pressable testID="briefing-burglar-show" accessibilityRole="button" accessibilityLabel={w.a11yShowNamed({ name: w.burglarTitle })} hitSlop={{ left: slop, right: slop }} onPress={() => router.push({ pathname: "/card/[code]", params: { code: MASTER_BURGLAR } })}>
        <CardThumb code={MASTER_BURGLAR} imagesrc={imagesrc} />
      </Pressable>
      <Label tone="muted">{w.burglarTitle}</Label>
      <FanMadeMark testID="briefing-burglar-fan-made" />
    </View>
  );
}

export function MasterBurglar({ index, choice, nameOf }: { index: number; choice: MasterBurglarChoice; nameOf: (code: string) => string }) {
  const w = useWords();
  const { heroes, value, onChange } = choice;
  const first = heroes[0];
  return (
    <View testID={`briefing-burglar-${index}`} className="mt-4">
      <BurglarTitle />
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
