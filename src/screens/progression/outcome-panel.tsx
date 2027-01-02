// What a progression's outcome says under the result (docs/design-system.md, Resolution and standalone outcome): "Won for {progression} · {step}", the next quest or the step that is done with the next step's new cards,
// and, in muted words, that a campaign the player has does not change, or that a win on Easy also counts. A Nightmare win that counts only later says so, under no heading. A loss that says nothing of the kind shows no panel. The words are in outcome.ts's reading; this file only draws them.
import { View } from "react-native";

import { panelSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { Eyebrow } from "../kit/chrome";
import type { ProgressionOutcome } from "./outcome";

export function ProgressionOutcomePanel({ outcome, name, nextName, campaignName }: { outcome: ProgressionOutcome; name: string; nextName: string | null; campaignName: string | null }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const { counted, later, stepDone, campaign, bonus, easyCounts } = outcome;
  const following = stepDone?.following ?? null;
  const cards = following && following.cards.names.length > 0 ? (following.cards.more > 0 ? w.progOutcomeCardsMore({ cards: following.cards.names.join(", "), count: following.cards.more }) : w.progOutcomeCards({ cards: following.cards.names.join(", ") })) : null;
  const lines = [
    later ? w.progOutcomeLater({ step: later.stepName }) : null,
    stepDone ? w.progOutcomeStepDone({ step: stepDone.stepName }) : counted && nextName ? w.progOutcomeNext({ quest: nextName }) : null,
    following ? w.progOutcomeNextStep({ step: following.name }) : null,
    cards,
    bonus ? w.progOutcomeBonus({ step: bonus.stepName }) : null,
    campaign && campaignName ? w.progOutcomeCampaign({ campaign: campaignName }) : null,
    easyCounts ? w.progOutcomeLoss : null,
  ].filter((line) => line !== null);
  if (!counted && lines.length === 0) return null;
  return (
    <View testID="outcome-progression" className="rounded-container" style={{ ...panelSurface(false, t), gap: 6 * s, paddingHorizontal: 16 * s, paddingVertical: 14 * s, marginTop: 16 * s }}>
      {counted ? (
        <Eyebrow tone="accent" header testID="outcome-progression-won">
          {w.progOutcomeWon({ name, step: counted.stepName })}
        </Eyebrow>
      ) : later ? null : (
        <Eyebrow header testID="outcome-progression-lost">
          {w.progOutcomeNotWon({ name })}
        </Eyebrow>
      )}
      {lines.map((line) => (
        <Text key={line} className="text-body text-muted">
          {line}
        </Text>
      ))}
    </View>
  );
}
