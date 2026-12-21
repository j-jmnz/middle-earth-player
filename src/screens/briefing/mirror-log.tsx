// The Mirror log on a seat's briefing (alep.the-mirror-of-galadriel-earning-a-boon, docs/design-system.md, Briefing): the boons the player has earned against each Villain, one count for each boon. A game of the app adds what it earns; a game played
// elsewhere is told here. The seat keeps a log for each Villain objective (BriefingSeat `mirrorLog`); a count of 0 keeps nothing.
import { useState } from "react";
import { Pressable, View } from "react-native";

import { MIRROR_BOONS, MIRROR_VILLAINS, mirrorCount, mirrorTotal, stepMirrorLog, type MirrorLogs } from "../../campaign/alep-standalone/mirror-log";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import { Label, ToggleChip } from "../kit/chrome";
import { FanMadeMark } from "../kit/fan-made-parts";

export type MirrorLogChoice = {
  // The seat's logs by Villain objective code.
  logs: MirrorLogs;
  // Whether the logs were filled in from the last finished game of the scenario.
  prefilled: boolean;
  onChange: (logs: MirrorLogs) => void;
};

function Step({ id, label, glyph, off, onPress }: { id: string; label: string; glyph: string; off: boolean; onPress: () => void }) {
  const t = useTableTokens();
  return (
    <Pressable testID={id} collapsable={false} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} onPress={onPress}>
      {({ pressed }) => (
        <View className="min-h-touch min-w-touch items-center justify-center rounded-control" style={pressed ? { backgroundColor: t.pressed } : undefined}>
          <Text className={`text-title ${off ? "text-faint" : "text-muted"}`}>{glyph}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function MirrorLog({ index, choice, nameOf }: { index: number; choice: MirrorLogChoice; nameOf: (code: string) => string }) {
  const w = useWords();
  const { logs, prefilled, onChange } = choice;
  const [villain, setVillain] = useState<string>(MIRROR_VILLAINS[0] ?? "");
  const total = mirrorTotal(logs, villain);
  return (
    <View testID={`briefing-mirror-${index}`} className="mt-4">
      <View className="flex-row items-center gap-2">
        <Label tone="muted">{w.mirrorLogTitle}</Label>
        <FanMadeMark testID={`briefing-mirror-fan-made-${index}`} />
      </View>
      <Label tone="muted" className="mt-1">
        {w.mirrorLogNote}
      </Label>
      {prefilled ? (
        <Label tone="muted" className="mt-1" testID={`briefing-mirror-prefilled-${index}`}>
          {w.mirrorLogPrefilled}
        </Label>
      ) : null}
      <View className="mt-2 flex-row flex-wrap gap-2">
        {MIRROR_VILLAINS.map((code) => (
          <ToggleChip key={code} testID={`briefing-mirror-villain-${index}-${code}`} label={`${nameOf(code)} · ${w.mirrorLogCount({ count: mirrorTotal(logs, code) })}`} selected={villain === code} onPress={() => setVillain(code)} />
        ))}
      </View>
      {total === 0 ? (
        <Label tone="muted" className="mt-1">
          {w.mirrorLogEmpty}
        </Label>
      ) : null}
      {MIRROR_BOONS.map(([code, copies]) => {
        const count = mirrorCount(logs, villain, code);
        return (
          <View key={code} testID={`briefing-mirror-boon-${index}-${code}`} className="flex-row items-center justify-between">
            <Text className={`flex-1 text-body ${count > 0 ? "text-accentHigh" : "text-muted"}`}>{nameOf(code)}</Text>
            <Step id={`briefing-mirror-less-${index}-${code}`} glyph="−" label={w.a11yMirrorRemove({ name: nameOf(code) })} off={count === 0} onPress={() => onChange(stepMirrorLog(logs, villain, code, -1))} />
            <Text testID={`briefing-mirror-count-${index}-${code}`} className="min-w-6 text-center font-display text-body">
              {String(count)}
            </Text>
            <Step id={`briefing-mirror-more-${index}-${code}`} glyph="+" label={w.a11yMirrorAdd({ name: nameOf(code) })} off={count >= copies} onPress={() => onChange(stepMirrorLog(logs, villain, code, 1))} />
          </View>
        );
      })}
    </View>
  );
}
