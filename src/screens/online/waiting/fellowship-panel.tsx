// Your fellowship (docs/design-system.md, Online play): a panel under the seats once both seats hold a deck. Facts only: the heroes of each sphere, the two starting threats, the heroes both decks hold and, at a table
// with Open hands on, the unique cards both decks hold with the rule that only one copy of each can be in play (`fellowshipOf`). No advice, no button.
import { View } from "react-native";

import type { Fellowship } from "../../../campaign/online";
import { Chip, Label, Panel, Section } from "../../kit/chrome";
import { usePalette } from "../../kit/palette-hook";
import { Text } from "../../../ui/text";
import { fellowshipSpoken, sphereChip, threatsValue, uniqueSentence } from "./words";
import { useWords } from "../../../ui/words";

function Row({ label, value, tone, testID }: { label: string; value: string; tone: "bone" | "danger" | "ok"; testID: string }) {
  const palette = usePalette();
  const color = tone === "danger" ? palette.danger : tone === "ok" ? palette.ok : palette.bone;
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Label tone="muted">{label}</Label>
      <Text testID={testID} numberOfLines={2} className="min-w-0 shrink text-right font-display text-body" style={{ color }}>
        {value}
      </Text>
    </View>
  );
}

export function FellowshipPanel({ facts }: { facts: Fellowship }) {
  const w = useWords();
  const shared = facts.sharedHeroes.length === 0 ? w.onWaNoneWord : facts.sharedHeroes.join(", ");
  const uniques = facts.uniques;
  const spoken = fellowshipSpoken([
    facts.spheres.map((one) => sphereChip(one.sphere, one.count, w)).join(", "),
    `${w.onWaThreatRow} ${threatsValue(facts.threats[0], facts.threats[1], w)}`,
    `${w.onWaHeroesBothRow} ${shared}`,
    uniques === null ? "" : `${w.onWaUniqueBothRow} ${uniques.length === 0 ? w.onWaNoneWord : uniques.length}`,
  ]);
  return (
    <View testID="online-fellowship" accessible accessibilityLabel={spoken}>
      <Section title={w.onWaFellowshipTitle} className="mt-5" />
      <Panel>
        <View className="gap-2">
          <View className="flex-row flex-wrap gap-2" testID="online-fellowship-spheres">
            {facts.spheres.map((one) => (
              <Chip key={one.sphere} label={sphereChip(one.sphere, one.count, w)} />
            ))}
          </View>
          <Row label={w.onWaThreatRow} value={threatsValue(facts.threats[0], facts.threats[1], w)} tone="bone" testID="online-fellowship-threats" />
          <Row label={w.onWaHeroesBothRow} value={shared} tone={facts.sharedHeroes.length === 0 ? "ok" : "danger"} testID="online-fellowship-heroes" />
          {uniques === null ? null : <Row label={w.onWaUniqueBothRow} value={uniques.length === 0 ? w.onWaNoneWord : String(uniques.length)} tone={uniques.length === 0 ? "ok" : "bone"} testID="online-fellowship-uniques" />}
          {uniques !== null && uniques.length > 0 ? (
            <Label tone="muted" testID="online-fellowship-unique-line">
              {uniqueSentence(uniques)}
            </Label>
          ) : null}
        </View>
      </Panel>
    </View>
  );
}
