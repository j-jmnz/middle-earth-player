// The Online save section when the second provider's identity already has an account (docs/architecture.md, Accounts; docs/design-system.md, Settings): the two online saves as the side tiles of the
// comparison, each named by its provider, the later one first, marked Latest and over the lighter wash, and under them one button for each, named by the account it keeps. A button asks in place
// what it deletes before it joins, so the answer is the player's.
import { useState } from "react";
import { View } from "react-native";

import { joinAsk, joinLine, keepSave, type Say } from "../../account/words";
import { AskInPlace } from "../../kit/ask-in-place";
import { BodyText, PrimaryButton, SecondaryButton, SideTile, SideTiles, TitledSection } from "../../kit/chrome";
import { useUiScale } from "../../../ui/ui-scale";
import { useWords } from "../../../ui/words";
import { joinPlan, type JoinState } from "./plan";
import { Said } from "./said";

type Props = { state: JoinState; now: number; said: Say | null; busy: boolean; onChoose: (side: "mine" | "theirs") => void; onCancel: () => void };

export function JoinRow({ state, now, said, busy, onChoose, onCancel }: Props) {
  const s = useUiScale();
  const w = useWords();
  const [choosing, setChoosing] = useState<"mine" | "theirs" | null>(null);
  const plan = joinPlan(state, now, w);
  const chosen = plan.find((choice) => choice.side === choosing) ?? null;
  return (
    <TitledSection title={w.acctJoinTitle} testID="app-settings-online-row">
      <BodyText>{joinLine(state.provider, w)}</BodyText>
      <SideTiles>
        {plan.map((choice) => (
          <SideTile key={choice.side} {...choice.tile} mark={choice.latest ? w.acctLatest : null} said={choice.text} testID={`app-settings-online-join-${choice.side}-line`} />
        ))}
      </SideTiles>
      {chosen ? (
        <AskInPlace
          testID="app-settings-online-join-ask"
          sentence={joinAsk(chosen.deleted, chosen.deletedFacts, w)}
          confirm={{
            label: w.acctJoinConfirm,
            testID: "app-settings-online-join-confirm",
            accessibilityLabel: "Delete the other online save and join the accounts",
            onPress: () => {
              setChoosing(null);
              onChoose(chosen.side);
            },
          }}
          keep={{ testID: "app-settings-online-join-keep", accessibilityLabel: "Keep both accounts as they are", onPress: () => setChoosing(null) }}
        />
      ) : (
        <View style={{ gap: 8 * s }}>
          {plan.map((choice) => {
            const keep = { label: keepSave(choice.kept, w), testID: `app-settings-online-join-${choice.side}`, accessibilityLabel: `${keepSave(choice.kept, w)}. ${choice.text}`, accessibilityHint: "Asks before it deletes the other online save", disabled: busy, onPress: () => setChoosing(choice.side) };
            return choice.latest ? <PrimaryButton key={choice.side} {...keep} /> : <SecondaryButton key={choice.side} {...keep} tone="bone" />;
          })}
        </View>
      )}
      <SecondaryButton label={w.acctCancel} tone="bone" testID="app-settings-online-cancel" accessibilityHint="Keeps both accounts as they are" disabled={busy} onPress={onCancel} />
      <Said said={said} />
    </TitledSection>
  );
}
