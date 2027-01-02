// One step of the Release order screen (docs/design-system.md, Progression): the current step as a panel with the accent ring, a step in play or won as a row with its quests, a step shown
// by its name alone as a faint row with a lock. The words are in step-words.ts and the rows in release-rows.ts; this file only draws them.
import { View } from "react-native";

import { panelSurface, rowSurface, selectedRingOf } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { Eyebrow, PrimaryButton, RingMark, TextButton } from "../kit/chrome";
import type { QuestRow, StepRow } from "./release-rows";
import { questNote, questSpoken, stepLine } from "./step-words";

export type StepActions = {
  /** `again`: Play again of a quest already won. */
  onPlay: (scenarioId: string, nightmare: boolean, again?: boolean) => void;
  onNewCards: (row: StepRow) => void;
  onSkip: (row: StepRow, skip: boolean) => void;
  /** Opens the campaign offered as a bonus (`StepRow.bonus`). */
  onBonus: () => void;
  /** The name of a place a quest was also won in. */
  placeName: (place: QuestRow["alsoWon"][number]) => string;
};

function Quest({ quest, row, actions }: { quest: QuestRow; row: StepRow; actions: StepActions }) {
  const w = useWords();
  const s = useUiScale();
  const note = questNote(quest, w, actions.placeName);
  const faint = quest.mark === "locked" || quest.mark === "coming";
  // The one open quest of the current step has the step's primary under the list; any other open quest has a text button.
  const primary = row.playable === quest.scenarioId;
  // A path with Nightmare steps holds the scenario twice, so the Nightmare quest's ids say so.
  const id = quest.nightmare ? `nightmare-${quest.scenarioId}` : quest.scenarioId;
  return (
    // A long button ("Play <quest>") goes under the name: beside it, it would leave the name no width.
    <View className="flex-row flex-wrap items-center justify-end" style={{ minHeight: 44 * s, columnGap: 12 * s }} testID={`progression-quest-${id}`}>
      <View className="flex-1 flex-row items-center" style={{ minWidth: 128 * s, gap: 12 * s }} accessible accessibilityLabel={questSpoken(quest, w, actions.placeName)}>
        <RingMark size={16} state={quest.mark === "won" ? "done" : quest.mark === "open" ? "current" : "locked"} />
        <View className="min-w-0 flex-1" importantForAccessibility="no-hide-descendants">
          <Text className={faint ? "text-body text-faint" : "text-body text-bone"}>{quest.shown}</Text>
          {note ? <Text className="text-label text-faint">{note}</Text> : null}
        </View>
      </View>
      {quest.mark === "won" ? (
        <TextButton small testID={`progression-again-${id}`} label={w.progPlayAgain} accessibilityLabel={w.progPlayAgainLabel({ quest: quest.name })} onPress={() => actions.onPlay(quest.scenarioId, quest.nightmare, true)} />
      ) : quest.mark === "open" && !primary ? (
        <View className="shrink">
          <TextButton small testID={`progression-play-${id}`} label={w.progPlay({ quest: quest.shown })} accessibilityLabel={w.progPlay({ quest: quest.name })} onPress={() => actions.onPlay(quest.scenarioId, quest.nightmare)} />
        </View>
      ) : null}
    </View>
  );
}

// A step shown by its name alone (locked, before the start, coming later) has no New cards: its cards are not the player's yet.
function StepActionsRow({ row, actions }: { row: StepRow; actions: StepActions }) {
  const w = useWords();
  const s = useUiScale();
  const { step } = row;
  return (
    <View className="flex-row flex-wrap items-center" style={{ gap: 8 * s }}>
      {row.newCards > 0 && row.quests !== null ? <TextButton small tone="accent" testID={`progression-cards-${step.id}`} label={w.progNewCards} accessibilityLabel={w.progNewCardsLabel({ step: step.name })} onPress={() => actions.onNewCards(row)} /> : null}
      {row.skippable ? <TextButton small testID={`progression-skip-${step.id}`} label={w.progSkip} accessibilityLabel={w.progSkipLabel({ step: step.name })} onPress={() => actions.onSkip(row, true)} /> : null}
      {row.returnable ? <TextButton small tone="accent" testID={`progression-return-${step.id}`} label={w.progReturn} accessibilityLabel={w.progReturnLabel({ step: step.name })} onPress={() => actions.onSkip(row, false)} /> : null}
    </View>
  );
}

// `compact` (the side pane of a short window): the quests that are locked or coming later fold into one line, so Play stays in view.
export function StepCard({ row, actions, compact = false }: { row: StepRow; actions: StepActions; compact?: boolean }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const { step } = row;
  const line = stepLine(row, w);
  const tag = row.step.optional ? w.progOptional : null;
  const soon = row.state === "coming" ? w.progComingLater : null;
  const stateWord = row.state === "won" ? w.progStepWon : row.state === "skipped" ? w.progSkipped : row.state === "locked" ? w.progStepLocked : row.state === "coming" ? w.progComingLater : "";
  const surface = row.current ? { ...panelSurface(false, t), boxShadow: selectedRingOf(t, 1.5) } : rowSurface(false, t);
  const space = { gap: 10 * s, paddingHorizontal: 16 * s, paddingVertical: 14 * s };
  if (row.quests === null) {
    // A step shown by its name alone: faint, with a lock; an optional one says so and can be skipped.
    return (
      <View testID={`progression-step-${step.id}`} className="rounded-item" style={{ ...surface, ...space }}>
        <View className="flex-row items-center" style={{ gap: 12 * s }} accessible accessibilityLabel={w.progStepSpoken({ name: step.name, state: stateWord || w.progStepLocked, year: row.year, line: [line, tag].filter((part) => part !== null).join(". ") })}>
          <RingMark size={14} state="locked" />
          <View className="min-w-0 flex-1" importantForAccessibility="no-hide-descendants">
            <Text className="font-display text-heading text-faint">{step.name}</Text>
            <Text className="text-label text-faint">{[row.year, line, tag, soon].filter((part) => part !== null).join(" · ")}</Text>
          </View>
        </View>
        <StepActionsRow row={row} actions={actions} />
      </View>
    );
  }
  const playable = row.quests.find((quest) => quest.scenarioId === row.playable);
  const shown = compact ? row.quests.filter((quest) => quest.mark !== "locked" && quest.mark !== "coming") : row.quests;
  const folded = row.quests.length - shown.length;
  return (
    <View testID={`progression-step-${step.id}`} className="rounded-container" style={{ ...surface, ...space }}>
      <View accessible accessibilityRole="header" accessibilityLabel={w.progStepSpoken({ name: step.name, state: row.current ? w.progStateCurrent : stateWord, year: row.year, line: [line, tag].filter((part) => part !== null).join(". ") })}>
        <View importantForAccessibility="no-hide-descendants">
          {row.current ? <Eyebrow tone="accent">{w.progCurrentStep({ year: row.year })}</Eyebrow> : null}
          <Text className={`font-display text-heading text-bone${row.current ? " mt-1" : ""}`}>{step.name}</Text>
          <Text className="text-label text-muted">{[row.current ? null : row.year, line, tag].filter((part) => part !== null).join(" · ")}</Text>
        </View>
      </View>
      <View style={{ gap: 4 * s }}>
        {shown.map((quest) => (
          <Quest key={quest.scenarioId} quest={quest} row={row} actions={actions} />
        ))}
        {folded > 0 ? (
          <Text className="text-label text-faint" testID={`progression-folded-${step.id}`}>
            {w.progLockedQuests({ count: folded })}
          </Text>
        ) : null}
      </View>
      {playable ? <PrimaryButton testID="progression-play" label={w.progPlay({ quest: playable.shown })} accessibilityLabel={w.progPlay({ quest: playable.name })} onPress={() => actions.onPlay(playable.scenarioId, playable.nightmare)} /> : null}
      {row.bonus ? (
        <View>
          <Text className="text-label text-muted">{w.progBonus}</Text>
          <View className="flex-row">
            <TextButton small tone="accent" testID="progression-bonus-campaign" label={w.progBonusPlay} onPress={actions.onBonus} />
          </View>
        </View>
      ) : null}
      <StepActionsRow row={row} actions={actions} />
    </View>
  );
}
