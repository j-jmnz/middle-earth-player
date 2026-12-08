// The Online save group when the second provider's identity already has an account (docs/plans/accounts.md, section 2): the two online saves, the later one first and marked Latest, and one
// choice for each. The line above them says the other one is deleted, so a choice is the player's answer.
import { View } from "react-native";

import { CANCEL, joinLine, JOIN_TITLE } from "../account/words";
import { SettingChoice } from "../../play/chrome/setting-row";
import { Label, SecondaryButton, TextButton } from "../kit/chrome";
import { joinPlan, type JoinState } from "./online-save-plan";

type Props = { state: JoinState; now: number; busy: boolean; onChoose: (side: "mine" | "theirs") => void; onCancel: () => void };

export function JoinRow({ state, now, busy, onChoose, onCancel }: Props) {
  return (
    <SettingChoice title={JOIN_TITLE} detail={joinLine(state.provider)} testID="app-settings-online-row">
      {joinPlan(state, now).map((choice) => (
        <View key={choice.side} className="items-start gap-1">
          <Label testID={`app-settings-online-join-${choice.side}-line`}>{choice.text}</Label>
          <SecondaryButton label="Keep this one" testID={`app-settings-online-join-${choice.side}`} accessibilityLabel={`Keep this online save. ${choice.text}`} accessibilityHint="Deletes the other online save" disabled={busy} onPress={() => onChoose(choice.side)} />
        </View>
      ))}
      <View className="-mx-3 items-start">
        <TextButton label={CANCEL} testID="app-settings-online-cancel" accessibilityHint="Keeps both accounts as they are" disabled={busy} onPress={onCancel} />
      </View>
    </SettingChoice>
  );
}
