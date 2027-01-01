// The Mirror log on a seat's briefing (alep.the-mirror-of-galadriel-earning-a-boon, docs/design-system.md, Briefing): the boons the player has earned against each Villain, one count for each boon. A game of the app adds what it earns; a game played
// elsewhere is told here. The seat keeps a log for each Villain objective (BriefingSeat `mirrorLog`); a count of 0 keeps nothing.
import { useSpanishNames } from "../../play/cards/spanish/card-names";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { MIRROR_VILLAIN_NAMES, MIRROR_VILLAINS, mirrorCount, mirrorTotal, shownBoons, stepMirrorLog, type MirrorLogs } from "../../campaign/alep-standalone/mirror-log";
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
        <View className="min-h-touch min-w-touch items-center justify-center rounded-control" style={pressed && !off ? { backgroundColor: t.pressed, opacity: 1 } : { opacity: off ? 0.3 : 1 }}>
          <Text className={`text-title ${off ? "text-faint" : "text-bone"}`}>{glyph}</Text>
        </View>
      )}
    </Pressable>
  );
}

function BoonRow({ index, boon, logs, villain, nameOf, onChange, onStep }: { index: number; boon: readonly [string, number]; logs: MirrorLogs; villain: string; nameOf: (code: string) => string; onChange: (logs: MirrorLogs) => void; onStep: (code: string) => void }) {
  const w = useWords();
  const [code, copies] = boon;
  const count = mirrorCount(logs, villain, code);
  // A row stays where it is once the player has touched it, even at 0, so a second tap lands on the same boon.
  const less = () => {
    onStep(code);
    onChange(stepMirrorLog(logs, villain, code, -1));
  };
  const more = () => {
    onStep(code);
    onChange(stepMirrorLog(logs, villain, code, 1));
  };
  const onAction = (actionName: string) => {
    if (actionName === "increment" && count < copies) more();
    if (actionName === "decrement" && count > 0) less();
  };
  // One adjustable row for a screen reader: it hears the boon and its count, and raises or lowers it (the buttons are for a finger).
  return (
    <View
      testID={`briefing-mirror-boon-${index}-${code}`}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={nameOf(code)}
      accessibilityValue={{ min: 0, max: copies, now: count, text: w.a11yMirrorCount({ count, copies }) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(event) => onAction(event.nativeEvent.actionName)}
      className="flex-row items-center justify-between"
    >
      <Text className={`flex-1 text-body ${count > 0 ? "text-accentHigh" : "text-muted"}`}>{nameOf(code)}</Text>
      <Step id={`briefing-mirror-less-${index}-${code}`} glyph="−" label={w.a11yMirrorRemove({ name: nameOf(code) })} off={count === 0} onPress={less} />
      <Text testID={`briefing-mirror-count-${index}-${code}`} className="min-w-6 text-center font-display text-body text-bone">
        {String(count)}
      </Text>
      <Step id={`briefing-mirror-more-${index}-${code}`} glyph="+" label={w.a11yMirrorAdd({ name: nameOf(code) })} off={count >= copies} onPress={more} />
    </View>
  );
}

export function MirrorLog({ index, choice, nameOf }: { index: number; choice: MirrorLogChoice; nameOf: (code: string) => string }) {
  const w = useWords();
  const { logs, prefilled, onChange } = choice;
  const [villain, setVillain] = useState<string>(MIRROR_VILLAINS[0] ?? "");
  const [adding, setAdding] = useState(false);
  // The boons the player has stepped: they keep their row at 0 until the panel closes or the Villain changes.
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const touch = (code: string) => setTouched((now) => (now.has(code) ? now : new Set(now).add(code)));
  const pickVillain = (code: string) => {
    setVillain(code);
    setTouched(new Set());
  };
  const toggleAdding = () => {
    setAdding(!adding);
    setTouched(new Set());
  };
  const total = mirrorTotal(logs, villain);
  // The short names the chips use are English; with Spanish card text a chip takes the card's whole Spanish name.
  const spanish = useSpanishNames();
  const villainName = (code: string): string => (spanish ? nameOf(code) : (MIRROR_VILLAIN_NAMES[code] ?? nameOf(code)));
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
          <ToggleChip key={code} testID={`briefing-mirror-villain-${index}-${code}`} label={`${villainName(code)} · ${w.mirrorLogCount({ count: mirrorTotal(logs, code) })}`} accessibilityLabel={`${villainName(code)}, ${nameOf(code)}, ${w.mirrorLogCount({ count: mirrorTotal(logs, code) })}`} selected={villain === code} onPress={() => pickVillain(code)} />
        ))}
      </View>
      {total === 0 ? (
        <Label tone="muted" className="mt-1">
          {w.mirrorLogEmpty}
        </Label>
      ) : null}
      {shownBoons(logs, villain, adding, touched).map((boon) => (
        <BoonRow key={boon[0]} index={index} boon={boon} logs={logs} villain={villain} nameOf={nameOf} onChange={onChange} onStep={touch} />
      ))}
      <View className="mt-2 flex-row">
        <ToggleChip testID={`briefing-mirror-add-${index}`} label={adding ? w.mirrorLogDone : w.mirrorLogAdd} selected={adding} onPress={toggleAdding} />
      </View>
    </View>
  );
}
