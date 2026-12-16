// The Play again sheet of an online result (docs/design-system.md, Online play, After the game): up to three choices as rows (the next scenario, the same scenario, the same scenario harder), a switch Keep the same decks (on) and a primary
// button that names the choice. It sits on the online paper sheet, in the theme in force. Nothing here opens a table: the result does, with what the sheet hands it.
import { useState } from "react";
import { Pressable, View } from "react-native";

import type { Difficulty } from "../../../catalog/scenario-data";
import { PrimaryButton, TextButton } from "../../kit/chrome";
import { SettingSwitch } from "../../../ui/setting-switch";
import { Text } from "../../../ui/text";
import { useUiScale, touch } from "../../../ui/ui-scale";
import { scenarioName } from "../../data/campaign-data";
import { Sheet, useNight } from "../sheets";
import type { AgainChoice } from "./choices";
import { AGAIN_HARDER, AGAIN_NEXT, AGAIN_NOT_NOW, AGAIN_SAME, AGAIN_SHEET_CLOSE, KEEP_DECKS, KEEP_DECKS_HINT, againChoiceLine, againSheetTitle, playChoiceHarder, playChoiceNext, playChoiceSame } from "./words";

const TITLES: Readonly<Record<AgainChoice["id"], string>> = { next: AGAIN_NEXT, same: AGAIN_SAME, harder: AGAIN_HARDER };

const buttonOf = (choice: AgainChoice): string => {
  const name = scenarioName(choice.scenarioId);
  return choice.id === "next" ? playChoiceNext(name) : choice.id === "same" ? playChoiceSame(name) : playChoiceHarder(name, choice.difficulty);
};

export type AgainPick = { scenarioId: string; difficulty: Difficulty; keep: boolean };

/** `lost`: the game was lost, so the same scenario stands first (a defeat is played again, not left behind). */
export function PlayAgainSheet({ open, name, choices, busy, lost, onClose, onPlay }: { open: boolean; name: string; choices: readonly AgainChoice[]; busy: boolean; lost: boolean; onClose: () => void; onPlay: (pick: AgainPick) => void }) {
  const night = useNight();
  const s = useUiScale();
  const [picked, setPicked] = useState<AgainChoice["id"] | null>(null);
  const [keep, setKeep] = useState(true);
  // One choice stands until the player taps another: after a defeat the same scenario; else the next scenario when it is offered, and the same one if not.
  const chosen = choices.find((choice) => choice.id === picked) ?? (lost ? choices.find((choice) => choice.id === "same") : undefined) ?? choices[0];
  if (!chosen) return null;
  const footer = (
    <View className="gap-2">
      <PrimaryButton testID="online-again-play" label={buttonOf(chosen)} surface={night ? "night" : "paper"} disabled={busy} onPress={() => onPlay({ scenarioId: chosen.scenarioId, difficulty: chosen.difficulty, keep })} />
      <View className="items-center">
        <TextButton testID="online-again-cancel" label={AGAIN_NOT_NOW} tone={night ? "accent" : "ink"} onPress={onClose} />
      </View>
    </View>
  );
  return (
    <Sheet visible={open} onClose={onClose} closeLabel={AGAIN_SHEET_CLOSE} testID="online-again-sheet" title={againSheetTitle(name)} footer={footer}>
      <View className="gap-2" accessibilityRole="radiogroup">
        {choices.map((choice) => {
          const on = choice.id === chosen.id;
          return (
            <Pressable
              key={choice.id}
              testID={`online-again-choice-${choice.id}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${TITLES[choice.id]}, ${againChoiceLine(scenarioName(choice.scenarioId), choice.difficulty)}`}
              onPress={() => setPicked(choice.id)}
              className={`flex-row items-center justify-between rounded-item border px-3 ${on ? (night ? "border-accent" : "border-ink") : night ? "border-hairline" : "border-inkMuted"}`}
              style={{ minHeight: touch(s, 56), paddingVertical: 8 * s }}
            >
              <View className="min-w-0 flex-1 pr-3">
                <Text className={`font-display text-title ${night ? "text-bone" : "text-ink"}`}>{TITLES[choice.id]}</Text>
                <Text className={`text-label ${night ? "text-muted" : "text-inkMuted"}`}>{againChoiceLine(scenarioName(choice.scenarioId), choice.difficulty)}</Text>
              </View>
              <View className={`rounded-full border ${on ? (night ? "border-accent bg-accent" : "border-ink bg-ink") : night ? "border-hairline" : "border-inkMuted"}`} style={{ width: 18 * s, height: 18 * s }} />
            </Pressable>
          );
        })}
      </View>
      <View className="mt-3">
        <SettingSwitch testID="online-again-keep" label={KEEP_DECKS} hint={KEEP_DECKS_HINT} value={keep} onChange={setKeep} surface={night ? "night" : "paper"} />
      </View>
    </Sheet>
  );
}
