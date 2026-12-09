// The Online save panel when the second provider's identity already has an account (docs/architecture.md, Accounts; docs/design-system.md, Settings): the two online saves, each named by its provider, the later one
// first, marked Latest and over the lighter wash, and one choice for each. A choice asks in place what it deletes before it joins, so the answer is the player's.
import { useState } from "react";
import { View } from "react-native";

import { CANCEL, JOIN_CONFIRM, joinAsk, joinLine, JOIN_TITLE, KEEP_THIS, type Say } from "../../account/words";
import { AskInPlace } from "../../kit/ask-in-place";
import { BodyText, Label, PrimaryButton, tileFill, TileButton, TilePanel } from "../../kit/chrome";
import { selectedWash } from "../../../ui/surfaces";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { useUiScale } from "../../../ui/ui-scale";
import { joinPlan, type JoinState } from "./plan";
import { Said } from "./said";

type Props = { state: JoinState; now: number; said: Say | null; busy: boolean; onChoose: (side: "mine" | "theirs") => void; onCancel: () => void };

export function JoinRow({ state, now, said, busy, onChoose, onCancel }: Props) {
  const t = useTableTokens();
  const s = useUiScale();
  const [choosing, setChoosing] = useState<"mine" | "theirs" | null>(null);
  const plan = joinPlan(state, now);
  const chosen = plan.find((choice) => choice.side === choosing) ?? null;
  return (
    <TilePanel title={JOIN_TITLE} testID="app-settings-online-row">
      <BodyText>{joinLine(state.provider)}</BodyText>
      {plan.map((choice) => {
        const keep = { label: KEEP_THIS, testID: `app-settings-online-join-${choice.side}`, accessibilityLabel: `Keep this online save. ${choice.text}`, accessibilityHint: "Asks before it deletes the other online save", disabled: busy, onPress: () => setChoosing(choice.side) };
        return (
          <View key={choice.side} style={{ gap: 8 * s }}>
            <View className="rounded-item" style={{ padding: 12 * s, ...(choice.latest ? selectedWash(t) : tileFill(false, t)) }}>
              <Label tone="bone" testID={`app-settings-online-join-${choice.side}-line`}>
                {choice.text}
              </Label>
            </View>
            {chosen ? null : choice.latest ? <PrimaryButton {...keep} /> : <TileButton {...keep} />}
          </View>
        );
      })}
      {chosen ? (
        <AskInPlace
          testID="app-settings-online-join-ask"
          sentence={joinAsk(chosen.deleted, chosen.deletedFacts)}
          confirm={{ label: JOIN_CONFIRM, testID: "app-settings-online-join-confirm", accessibilityLabel: "Delete the other online save and join the accounts", onPress: () => (setChoosing(null), onChoose(chosen.side)) }}
          keep={{ testID: "app-settings-online-join-keep", accessibilityLabel: "Keep both accounts as they are", onPress: () => setChoosing(null) }}
        />
      ) : null}
      <TileButton label={CANCEL} testID="app-settings-online-cancel" accessibilityHint="Keeps both accounts as they are" disabled={busy} onPress={onCancel} />
      <Said said={said} />
    </TilePanel>
  );
}
