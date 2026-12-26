// The two rows of chips under the card pool's search: the type chips and the sphere toggles (docs/design-system.md, Card pool).
import { useEffect, useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { ToggleChip, sphereLabel, typeLabel } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { GameIcon } from "../../ui/game-icon";
import { SPHERE_TINT, type IconName } from "../../ui/icon-map";
import { Text } from "../../ui/text";
import { chipSurface } from "../../ui/surfaces";
import { withAlphaHex } from "../../ui/tokens";
import { useTableTokens } from "../../ui/use-table-tokens";
import { touch, useUiScale } from "../../ui/ui-scale";
import { toggleSphere } from "./filter";
import { withSound } from "../../ui/sound/sound";
import { useWords, type Words } from "../../ui/words";

// Night chips for the type, one tap from the search field: only types, one picked at a time. The filter sheet leaves the type to them and
// holds the switches (Applied only, My collection).
export function TypeChips({
  types,
  value,
  onChange,
  request,
  wrap,
}: {
  types: { code: string; name: string }[];
  value: string | null;
  onChange: (next: string | null) => void;
  // A request from outside the pool: the row scrolls to the chip it chose.
  request: { type: string | null } | null;
  // Every chip on as many lines as they need, not one row that scrolls sideways.
  wrap?: boolean;
}) {
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipX = useRef(new Map<string, number>());
  useEffect(() => {
    if (!request) return;
    const x = chipX.current.get(request.type ?? "all");
    if (x != null) row.current?.scrollTo({ x: Math.max(0, x - 24), animated: true });
  }, [request]);
  const w = useWords();
  const options = typeOptions(types, w);
  const chips = options.map((option) => (
    <ToggleChip
      key={option.code ?? "all"}
      testID={`pool-type-${option.code ?? "all"}`}
      label={option.name}
      selected={value === option.code}
      onPress={() => onChange(option.code)}
      onLayout={(event) => chipX.current.set(option.code ?? "all", event.nativeEvent.layout.x)}
    />
  ));
  if (wrap) return <View className="mt-1 flex-row flex-wrap gap-1.5">{chips}</View>;
  return (
    <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" className="-mx-6 mt-1 grow-0" contentContainerClassName="gap-1.5 px-6">
      {chips}
    </ScrollView>
  );
}

/** The type choices in order, All first, each named in the menu's language: the chip row's and the filter sheet's. */
export function typeOptions(types: readonly { code: string; name: string }[], w: Words): { code: string | null; name: string }[] {
  return [{ code: null, name: w.dlStatusAll }, ...types.map((type) => ({ code: type.code, name: typeLabel(type.code, type.name, w) }))];
}

// The five sphere toggles under the search: a 44 pt capsule each, the sphere's printed icon in its colour with a glow on a wash of that
// colour when on, grey on the tonal fill when off. Each turns its sphere on or off, so several can be on at once: a card in any of them stays.
// `named` (the Cards tab with its filters docked) lists these spheres instead, each with its word beside the icon, on as many lines as they need.
const SPHERES = ["leadership", "tactics", "spirit", "lore", "neutral"] as const;

// `only` (a small phone, whose filter sheet holds the rest) lists the spheres that are on, so each is seen and turned off without the sheet.
export function SphereToggles({ value, onChange, named, only }: { value: readonly string[]; onChange: (next: string[]) => void; named?: readonly { code: string; name: string }[] | null; only?: readonly string[] }) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const box = touch(s, 44);
  const spheres = only ?? (named ? named.map((entry) => entry.code) : SPHERES);
  return (
    <View className={`flex-row${only ? "" : " mt-2"}${named || only ? " flex-wrap" : ""}`} style={{ gap: 6 * s }} accessibilityLabel={w.plSphere}>
      {spheres.map((sphere) => {
        const on = value.includes(sphere);
        const tint = SPHERE_TINT[sphere] ?? "faint";
        const color = palette[tint];
        const word = named?.find((entry) => entry.code === sphere)?.name;
        return (
          <Pressable
            key={sphere}
            testID={`pool-sphere-${sphere}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            accessibilityLabel={sphereLabel(sphere, w)}
            // Turning a sphere on plays the choice's sound; turning it off plays the toggle-off sound.
            onPress={withSound(() => onChange(toggleSphere(value, sphere)), on ? "ui.toggle-off" : "ui.select")}
          >
            {({ pressed }) => (
              <View
                className={`items-center justify-center rounded-control${word ? " flex-row gap-2 px-3.5" : ""}`}
                style={{ width: word ? undefined : box, height: box, ...(on ? { backgroundColor: withAlphaHex(color, 0.22) } : chipSurface(false, pressed, t)) }}
              >
                <View style={on ? { filter: `drop-shadow(0 0 5px ${withAlphaHex(color, 0.8)})` } : undefined}>
                  <GameIcon name={sphere as IconName} size={20 * s} tint={on ? tint : "faint"} />
                </View>
                {word ? <Text className={on ? "text-label font-semibold text-bone" : "text-label text-muted"}>{word}</Text> : null}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export { typeLabel };
