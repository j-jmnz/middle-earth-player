// The Online save group when signed in (docs/architecture.md, Accounts): the label, the device's time over the online save's, the later one marked Latest, the state's line and its one
// button or two choices, then the Upload automatically switch, the other provider, Sign out and Delete. Whatever replaces saves asks in place first, as a file restore does; the question
// names which side is replaced, and the answer carries the online save the question showed.
import { useState, type ReactNode } from "react";
import { View } from "react-native";

import type { Provider } from "../../account/facts";
import type { SessionState } from "../../account/session";
import type { Answered } from "../../account/sync-run";
import { addLabel, AUTO_LABEL, autoHelp, CHECK_AGAIN, choiceAsk, DELETE_ACCOUNT, DELETE_CONFIRM, deleteAsk, REPLACE, SIGN_OUT, signedInLine, TITLE, withLatest, type Place, type Say } from "../../account/words";
import { SettingChoice } from "../../../play/chrome/setting-row";
import { AskInPlace } from "../../kit/ask-in-place";
import { BodyText, Label, SecondaryButton, SettingSwitch, TextButton } from "../../kit/chrome";
import { planOf, type OnlineView } from "./plan";
import { Said } from "./said";

/** What a question that stands asks: the button's get, one of the two choices, or the delete. `seen` is the revision of the online save the player was looking at (null when none). */
type Asking = { what: "get" | "device" | "online" | "delete"; seen: string | null } | null;

type Props = {
  state: Extract<SessionState, { kind: "signed-in" }>;
  view: OnlineView;
  said: Say | null;
  place: Place;
  /** True in the web app, whose automatic upload runs when the app or the page opens, not when the app is left. */
  webApp: boolean;
  busy: boolean;
  onUpload: (replace?: Answered) => void;
  onGet: (answered: Answered) => void;
  onAuto: (on: boolean) => void;
  onAdd: (provider: Provider) => void;
  onSignOut: () => void;
  onDelete: () => void;
  onCheck: () => void;
};

export function SignedInRow({ state, view, said, place, webApp, busy, onUpload, onGet, onAuto, onAdd, onSignOut, onDelete, onCheck }: Props) {
  const [asking, setAsking] = useState<Asking>(null);
  const plan = planOf(view, state.provider, state.providers, place);
  const words = plan.words;
  const add = plan.add;
  const shown = view.read.kind === "ready" ? (view.read.online?.revision ?? null) : null;
  const answer = (action: () => void) => () => {
    setAsking(null);
    action();
  };
  const keep = (what: string) => ({ testID: "app-settings-online-keep", accessibilityLabel: what, onPress: () => setAsking(null) });
  const ask = (what: "get" | "device" | "online" | "delete") => setAsking({ what, seen: shown });

  // What the state offers: its one button, or its two choices; in place of them while a question stands. The Replace answer is made only here, with the online save the question showed.
  let offer: ReactNode = null;
  if (asking?.what === "get" || asking?.what === "online") {
    const sentence = asking.what === "get" ? (words?.button?.ask ?? "") : choiceAsk("online", plan.later ?? "online", place);
    const seen = asking.seen;
    offer = (
      <AskInPlace testID="app-settings-online-ask" sentence={sentence} confirm={{ label: REPLACE, testID: "app-settings-online-confirm", accessibilityLabel: `Replace everything on ${place} with the online save`, onPress: answer(() => onGet({ asked: true, seen })) }} keep={keep(`Keep what is on ${place}`)} />
    );
  } else if (asking?.what === "device") {
    const seen = asking.seen;
    offer = (
      <AskInPlace testID="app-settings-online-ask" sentence={choiceAsk("device", plan.later ?? "device", place)} confirm={{ label: REPLACE, testID: "app-settings-online-confirm", accessibilityLabel: `Replace the online save with the saves on ${place}`, onPress: answer(() => onUpload({ asked: true, seen })) }} keep={keep("Keep the online save")} />
    );
  } else if (words?.button) {
    const { label, ask: question } = words.button;
    offer = (
      <View className="items-start">
        <SecondaryButton label={label} testID={question === null ? "app-settings-online-upload" : "app-settings-online-get"} accessibilityHint={question === null ? `Puts the saves on ${place} online` : `Asks before it replaces the saves on ${place}`} disabled={busy} onPress={question === null ? () => onUpload() : () => ask("get")} />
      </View>
    );
  } else if (words?.choices) {
    offer = (
      <View className="-mx-3 items-start">
        {words.choices.map((choice) => (
          <TextButton key={choice.side} label={withLatest(choice.label, choice.latest)} tone="accent" testID={`app-settings-online-keep-${choice.side}`} accessibilityHint="Asks before it replaces anything" disabled={busy} onPress={() => ask(choice.side)} />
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
        {/* The other provider's line stands above the upload: it is what a player with two accounts reads before they upload to the wrong one. */}
        {words?.extra ? <Label testID="app-settings-online-extra">{words.extra}</Label> : null}
        {offer}
        <Said said={said} />
      </SettingChoice>
      <SettingSwitch roomy label={AUTO_LABEL} detail={autoHelp(place, webApp)} hint={autoHelp(place, webApp)} value={view.auto} onChange={onAuto} testID="app-settings-online-auto" />
      <View className="-mx-3 items-start">
        {add ? <TextButton label={addLabel(add)} tone="accent" testID={`app-settings-online-add-${add}`} accessibilityHint="Opens the sign-in in your browser" disabled={busy} onPress={() => onAdd(add)} /> : null}
        <TextButton label={SIGN_OUT} testID="app-settings-online-sign-out" accessibilityHint="Signs out. Your saves and the online save stay" disabled={busy} onPress={onSignOut} />
        {asking?.what === "delete" ? null : <TextButton label={DELETE_ACCOUNT} tone="danger" testID="app-settings-online-delete" accessibilityHint="Asks before it deletes anything" disabled={busy} onPress={() => ask("delete")} />}
      </View>
      {asking?.what === "delete" ? (
        <AskInPlace testID="app-settings-online-delete-ask" sentence={deleteAsk(place)} confirm={{ label: DELETE_CONFIRM, testID: "app-settings-online-delete-confirm", accessibilityLabel: "Delete your account and the online save", onPress: answer(onDelete) }} keep={{ testID: "app-settings-online-delete-keep", accessibilityLabel: "Keep your account and the online save", onPress: () => setAsking(null) }} />
      ) : null}
    </View>
  );
}
