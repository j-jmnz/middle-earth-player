// The Online save group when the second provider's identity already has an account (docs/architecture.md, Accounts): the two online saves, each named by its provider, the later one first and
// marked Latest, and one choice for each. A choice asks in place what it deletes before it joins, so the answer is the player's.
import { useState } from "react";
import { View } from "react-native";

import { CANCEL, JOIN_CONFIRM, joinAsk, joinLine, JOIN_TITLE, KEEP_THIS, type Say } from "../../account/words";
import { SettingChoice } from "../../../play/chrome/setting-row";
import { AskInPlace } from "../../kit/ask-in-place";
import { Label, SecondaryButton, TextButton } from "../../kit/chrome";
import { joinPlan, type JoinState } from "./plan";
import { Said } from "./said";

type Props = { state: JoinState; now: number; said: Say | null; busy: boolean; onChoose: (side: "mine" | "theirs") => void; onCancel: () => void };

export function JoinRow({ state, now, said, busy, onChoose, onCancel }: Props) {
  const [choosing, setChoosing] = useState<"mine" | "theirs" | null>(null);
  const plan = joinPlan(state, now);
  const chosen = plan.find((choice) => choice.side === choosing) ?? null;
  return (
    <SettingChoice title={JOIN_TITLE} detail={joinLine(state.provider)} testID="app-settings-online-row">
      {plan.map((choice) => (
        <View key={choice.side} className="items-start gap-1">
          <Label testID={`app-settings-online-join-${choice.side}-line`}>{choice.text}</Label>
          {chosen ? null : (
            <SecondaryButton label={KEEP_THIS} testID={`app-settings-online-join-${choice.side}`} accessibilityLabel={`Keep this online save. ${choice.text}`} accessibilityHint="Asks before it deletes the other online save" disabled={busy} onPress={() => setChoosing(choice.side)} />
          )}
        </View>
      ))}
      {chosen ? (
        <AskInPlace
          testID="app-settings-online-join-ask"
          sentence={joinAsk(chosen.deleted, chosen.deletedFacts)}
          confirm={{ label: JOIN_CONFIRM, testID: "app-settings-online-join-confirm", accessibilityLabel: "Delete the other online save and join the accounts", onPress: () => (setChoosing(null), onChoose(chosen.side)) }}
          keep={{ testID: "app-settings-online-join-keep", accessibilityLabel: "Keep both accounts as they are", onPress: () => setChoosing(null) }}
        />
      ) : null}
      <View className="-mx-3 items-start">
        <TextButton label={CANCEL} testID="app-settings-online-cancel" accessibilityHint="Keeps both accounts as they are" disabled={busy} onPress={onCancel} />
      </View>
      <Said said={said} />
    </SettingChoice>
  );
}
