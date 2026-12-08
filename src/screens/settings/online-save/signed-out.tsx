// The Online save group when nobody is signed in, when a session ended and while a sign-in waits (docs/plans/accounts.md, section 5). Every word is the account module's (words.ts).
import { useState } from "react";
import { View } from "react-native";

import { PROVIDERS, type Provider } from "../../account/facts";
import type { SessionState } from "../../account/session";
import { CANCEL, CODE_BUTTON, CODE_HELP, CODE_LABEL, ENDED_LINE, signInLabel, SIGNED_OUT_LINE, signingInLine, TITLE } from "../../account/words";
import { SettingChoice } from "../../../play/chrome/setting-row";
import { Label, SearchField, SecondaryButton, TextButton } from "../../kit/chrome";

type Props = {
  state: Extract<SessionState, { kind: "signed-out" | "ended" | "signing-in" }>;
  busy: boolean;
  onSignIn: (provider: Provider) => void;
  onCancel: () => void;
  onCode: (text: string) => void;
};

export function SignedOutRow({ state, busy, onSignIn, onCancel, onCode }: Props) {
  const [code, setCode] = useState("");
  if (state.kind === "signing-in") {
    return (
      <SettingChoice title={TITLE} detail={signingInLine(state.provider, state.adding)} testID="app-settings-online-row">
        {/* The desktop's page stays where it is: the player types the code the browser's page shows. The web app and the phone are brought back with the code in the address. */}
        {state.returnKind === "poll" ? (
          <View className="gap-2">
            <Label testID="app-settings-online-code-help">{CODE_HELP}</Label>
            <View className="flex-row flex-wrap items-center gap-3">
              <SearchField search={false} value={code} onChangeText={setCode} placeholder="Code" testID="app-settings-online-code" accessibilityLabel={CODE_LABEL} accessibilityHint="Type the code the browser shows" minWidth={160} />
              <SecondaryButton label={CODE_BUTTON} testID="app-settings-online-code-go" accessibilityHint="Finishes the sign-in with the code" disabled={busy || code.trim() === ""} onPress={() => onCode(code)} />
            </View>
          </View>
        ) : null}
        <View className="-mx-3 items-start">
          <TextButton label={CANCEL} testID="app-settings-online-cancel" accessibilityHint="Stops the sign-in" disabled={busy} onPress={onCancel} />
        </View>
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
    </SettingChoice>
  );
}
