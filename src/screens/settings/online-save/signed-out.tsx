// The Online save group when nobody is signed in, when a session ended and while a sign-in waits (docs/architecture.md, Accounts). Every word is the account module's (words.ts).
import { useState } from "react";
import { View } from "react-native";

import { PROVIDERS, type Provider } from "../../account/facts";
import type { SessionState } from "../../account/session";
import { CANCEL, CODE_BUTTON, CODE_LABEL, CODE_PLACEHOLDER, codeWaitingLine, ENDED_LINE, signInLabel, SIGNED_OUT_LINE, signingInLine, TITLE, type Say } from "../../account/words";
import { SettingChoice } from "../../../play/chrome/setting-row";
import { Label, SearchField, SecondaryButton, TextButton } from "../../kit/chrome";
import { Said } from "./said";

type Props = {
  state: Extract<SessionState, { kind: "signed-out" | "ended" | "signing-in" }>;
  said: Say | null;
  busy: boolean;
  onSignIn: (provider: Provider) => void;
  onCancel: () => void;
  onCode: (text: string) => void;
};

export function SignedOutRow({ state, said, busy, onSignIn, onCancel, onCode }: Props) {
  const [code, setCode] = useState("");
  // Enter in the field and the button do the same: finish with the code that is typed, when there is one and nothing else is under way.
  const finish = () => {
    if (!busy && code.trim() !== "") onCode(code);
  };
  if (state.kind === "signing-in") {
    return (
      <SettingChoice title={TITLE} detail={state.returnKind === "poll" ? codeWaitingLine(state.provider, state.adding) : signingInLine(state.provider, state.adding)} testID="app-settings-online-row">
        {/* The desktop's page stays where it is: the player types the code the browser's page shows. The web app and the phone are brought back with the code in the address. */}
        {state.returnKind === "poll" ? (
          <View className="flex-row flex-wrap items-center gap-3">
            <SearchField search={false} value={code} onChangeText={setCode} placeholder={CODE_PLACEHOLDER} testID="app-settings-online-code" accessibilityLabel={CODE_LABEL} accessibilityHint="Type the code the browser shows" minWidth={160} onSubmit={finish} />
            <SecondaryButton label={CODE_BUTTON} testID="app-settings-online-code-go" accessibilityHint="Finishes the sign-in with the code" disabled={busy || code.trim() === ""} onPress={finish} />
          </View>
        ) : null}
        <View className="-mx-3 items-start">
          <TextButton label={CANCEL} testID="app-settings-online-cancel" accessibilityHint="Stops the sign-in" disabled={busy} onPress={onCancel} />
        </View>
        <Said said={said} />
      </SettingChoice>
    );
  }
  return (
    <SettingChoice title={TITLE} detail={SIGNED_OUT_LINE} testID="app-settings-online-row">
      {state.kind === "ended" ? <Label testID="app-settings-online-ended">{ENDED_LINE}</Label> : null}
      {/* Two quiet buttons: the file backup stays the page's main action. */}
      <View className="-mx-3 flex-row flex-wrap items-start">
        {PROVIDERS.map((provider) => (
          <TextButton key={provider} label={signInLabel(provider)} tone="accent" testID={`app-settings-online-sign-in-${provider}`} accessibilityHint="Opens the sign-in in your browser" disabled={busy} onPress={() => onSignIn(provider)} />
        ))}
      </View>
      <Said said={said} />
    </SettingChoice>
  );
}
