// The Online save group when signed in (docs/plans/accounts.md, sections 5 and 6): the label, the device's time over the online save's, the later one marked Latest, the state's line and its one
// button or two choices, then the Upload automatically switch, the other provider, Sign out and Delete. Whatever replaces saves asks in place first, as a file restore does.
import { useState, type ReactNode } from "react";
import { View } from "react-native";

import type { Provider } from "../../account/facts";
import type { SessionState } from "../../account/session";
import type { Answered } from "../../account/sync-run";
import { addLabel, AUTO_HELP, AUTO_LABEL, CHECK_AGAIN, choiceAsk, DELETE_ACCOUNT, DELETE_ASK, DELETE_CONFIRM, REPLACE, SIGN_OUT, signedInLine, TITLE, withLatest } from "../../account/words";
import { SettingChoice } from "../../../play/chrome/setting-row";
import { AskInPlace } from "../../kit/ask-in-place";
import { BodyText, Label, SecondaryButton, SettingSwitch, TextButton } from "../../kit/chrome";
import { planOf, type OnlineView } from "./plan";

/** The player's answer to a question that said what would be replaced: made only here, by the Replace beside an in-place question. */
const ANSWERED: Answered = { asked: true };

type Asking = "get" | "device" | "online" | "delete" | null;

type Props = {
  state: Extract<SessionState, { kind: "signed-in" }>;
  view: OnlineView;
  busy: boolean;
  onUpload: (replace?: Answered) => void;
  onGet: (answered: Answered) => void;
  onAuto: (on: boolean) => void;
  onAdd: (provider: Provider) => void;
  onSignOut: () => void;
  onDelete: () => void;
  onCheck: () => void;
};

export function SignedInRow({ state, view, busy, onUpload, onGet, onAuto, onAdd, onSignOut, onDelete, onCheck }: Props) {
  const [asking, setAsking] = useState<Asking>(null);
  const plan = planOf(view, state.provider, state.providers);
  const words = plan.words;
  const add = plan.add;
  const answer = (action: () => void) => () => {
    setAsking(null);
    action();
  };
  const keep = (what: string) => ({ testID: "app-settings-online-keep", accessibilityLabel: what, onPress: () => setAsking(null) });

  // What the state offers: its one button, or its two choices; in place of them while a question stands.
  let offer: ReactNode = null;
  if (asking === "get" || asking === "online") {
    offer = (
      <AskInPlace testID="app-settings-online-ask" sentence={choiceAsk("online")} confirm={{ label: REPLACE, testID: "app-settings-online-confirm", accessibilityLabel: "Replace everything on this device with the online save", onPress: answer(() => onGet(ANSWERED)) }} keep={keep("Keep what is on this device")} />
    );
  } else if (asking === "device") {
    offer = (
      <AskInPlace testID="app-settings-online-ask" sentence={choiceAsk("device")} confirm={{ label: REPLACE, testID: "app-settings-online-confirm", accessibilityLabel: "Replace the online save with the saves on this device", onPress: answer(() => onUpload(ANSWERED)) }} keep={keep("Keep the online save")} />
    );
  } else if (words?.button) {
    const { label, ask } = words.button;
    offer = (
      <View className="items-start">
        <SecondaryButton label={label} testID={ask === null ? "app-settings-online-upload" : "app-settings-online-get"} accessibilityHint={ask === null ? "Puts the saves on this device online" : "Asks before it replaces the saves on this device"} disabled={busy} onPress={ask === null ? () => onUpload() : () => setAsking("get")} />
      </View>
    );
  } else if (words?.choices) {
    offer = (
      <View className="-mx-3 items-start">
        {words.choices.map((choice) => (
          <TextButton key={choice.side} label={withLatest(choice.label, choice.latest)} tone="accent" testID={`app-settings-online-keep-${choice.side}`} accessibilityHint="Asks before it replaces anything" disabled={busy} onPress={() => setAsking(choice.side)} />
        ))}
      </View>
    );
  }

  return (
    <View testID="app-settings-online-group">
      <SettingChoice title={TITLE} detail={signedInLine(state.provider, state.label)} testID="app-settings-online-row">
        {plan.device ? <Label testID="app-settings-online-device">{plan.device}</Label> : null}
        {plan.online ? <Label testID="app-settings-online-online">{plan.online}</Label> : null}
        {plan.uploaded ? <Label testID="app-settings-online-uploaded">{plan.uploaded}</Label> : null}
        {plan.line ? (
          <BodyText testID="app-settings-online-state" tone={plan.line.failed ? "danger" : "bone"}>
            {plan.line.text}
          </BodyText>
        ) : null}
        {plan.retry ? (
          <View className="-mx-3 items-start">
            <TextButton label={CHECK_AGAIN} tone="accent" testID="app-settings-online-check" accessibilityHint="Asks the account server again" disabled={busy} onPress={onCheck} />
          </View>
        ) : null}
        {offer}
        {words?.extra ? <Label testID="app-settings-online-extra">{words.extra}</Label> : null}
      </SettingChoice>
      <SettingSwitch roomy label={AUTO_LABEL} detail={AUTO_HELP} hint={AUTO_HELP} value={view.auto} onChange={onAuto} testID="app-settings-online-auto" />
      <View className="-mx-3 items-start">
        {add ? <TextButton label={addLabel(add)} tone="accent" testID={`app-settings-online-add-${add}`} accessibilityHint="Opens the sign-in in your browser" disabled={busy} onPress={() => onAdd(add)} /> : null}
        <TextButton label={SIGN_OUT} testID="app-settings-online-sign-out" accessibilityHint="Signs out. Your saves and the online save stay" disabled={busy} onPress={onSignOut} />
        {asking === "delete" ? null : <TextButton label={DELETE_ACCOUNT} tone="danger" testID="app-settings-online-delete" accessibilityHint="Asks before it deletes anything" disabled={busy} onPress={() => setAsking("delete")} />}
      </View>
      {asking === "delete" ? (
        <AskInPlace testID="app-settings-online-delete-ask" sentence={DELETE_ASK} confirm={{ label: DELETE_CONFIRM, testID: "app-settings-online-delete-confirm", accessibilityLabel: "Delete your account and the online save", onPress: answer(onDelete) }} keep={{ testID: "app-settings-online-delete-keep", accessibilityLabel: "Keep your account and the online save", onPress: () => setAsking(null) }} />
      ) : null}
    </View>
  );
}
