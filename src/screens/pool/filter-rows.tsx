// The two rows of chips under the card pool's search: the type chips and the sphere toggles (docs/design-system.md, Card pool).
import { useEffect, useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { ToggleChip, sphereWord } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { GameIcon } from "../../ui/game-icon";
import { SPHERE_TINT } from "../../ui/icon-map";
import { chipSurface } from "../../ui/surfaces";
import { withAlphaHex } from "../../ui/tokens";
import { useTableTokens } from "../../ui/use-table-tokens";
import { touch, useUiScale } from "../../ui/ui-scale";
import { withSound } from "../../ui/sound/sound";
import { useWords, type Words } from "../../ui/words";

// Night chips for the type, one tap from the search field: only types, one picked at a time. The filter sheet leaves the type to them and
// holds the switches (Applied only, My collection).
export function TypeChips({
  types,
  value,
  onChange,
  request,
}: {
  types: { code: string; name: string }[];
  value: string | null;
  onChange: (next: string | null) => void;
  // A request from outside the pool: the row scrolls to the chip it chose.
  request: { type: string | null } | null;
}) {
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipX = useRef(new Map<string, number>());
  useEffect(() => {
    if (!request) return;
    const x = chipX.current.get(request.type ?? "all");
    if (x != null) row.current?.scrollTo({ x: Math.max(0, x - 24), animated: true });
  }, [request]);
  const w = useWords();
  const options = [{ code: null, name: w.dlStatusAll }, ...types.map((type) => ({ code: type.code, name: typeLabel(type.code, type.name, w) }))];
  return (
    <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" className="-mx-6 mt-1 grow-0" contentContainerClassName="gap-1.5 px-6">
      {options.map((option) => (
        <ToggleChip
          key={option.code ?? "all"}
          testID={`pool-type-${option.code ?? "all"}`}
          label={option.name}
          selected={value === option.code}
          onPress={() => onChange(option.code)}
          onLayout={(event) => chipX.current.set(option.code ?? "all", event.nativeEvent.layout.x)}
        />
      ))}
    </ScrollView>
  );
}

// A card type's chip word in the table's language: the types the app names (the ones a deck holds, the MotK heroes chip); any other type as the data gives it.
export function typeLabel(code: string, name: string, w: Words): string {
  switch (code) {
    case "hero":
      return w.plTypeHero;
    case "ally":
      return w.plTypeAlly;
    case "attachment":
      return w.plTypeAttachment;
    case "event":
      return w.plTypeEvent;
    case "contract":
      return w.plTypeContract;
    case "player-objective":
      return w.plTypeObjective;
    case "player-side-quest":
      return w.plTypeSideQuest;
    case "motk-heroes":
      return w.plMotkHeroes;
    default:
      return name;
  }
}

// The five sphere toggles under the search: a 44 pt capsule each, the sphere's printed icon in its colour with a glow on a wash of that
// colour when on, grey on the tonal fill when off. A second tap turns a sphere off again.
const SPHERES = ["leadership", "tactics", "spirit", "lore", "neutral"] as const;

export function SphereToggles({ value, onChange }: { value: string | null; onChange: (next: string | null) => void }) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const box = touch(s, 44);
  return (
    <View className="mt-2 flex-row" style={{ gap: 6 * s }} accessibilityRole="radiogroup" accessibilityLabel="Sphere">
      {SPHERES.map((sphere) => {
        const on = value === sphere;
        const tint = SPHERE_TINT[sphere] ?? "faint";
        const color = palette[tint];
        return (
          <Pressable
            key={sphere}
            testID={`pool-sphere-${sphere}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, checked: on }}
            aria-checked={on}
            accessibilityLabel={sphereWord(sphere)}
            // Picking a sphere plays the choice's sound; tapping the picked one again clears the filter.
            onPress={withSound(() => onChange(on ? null : sphere), on ? "ui.toggle-off" : "ui.select")}
          >
            {({ pressed }) => (
              <View
                className="items-center justify-center rounded-control"
                style={{ width: box, height: box, ...(on ? { backgroundColor: withAlphaHex(color, 0.22) } : chipSurface(false, pressed, t)) }}
              >
                <View style={on ? { filter: `drop-shadow(0 0 5px ${withAlphaHex(color, 0.8)})` } : undefined}>
                  <GameIcon name={sphere} size={20 * s} tint={on ? tint : "faint"} />
                </View>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
