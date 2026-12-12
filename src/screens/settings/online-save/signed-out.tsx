// The Online save section when nobody is signed in, when a session ended and while a sign-in waits (docs/architecture.md, Accounts; docs/design-system.md, Settings). Every word is the account module's (words.ts).
import { useState } from "react";
import { View } from "react-native";

import { PROVIDERS, type Provider } from "../../account/facts";
import type { SessionState } from "../../account/session";
import { codeWaitingLine, signInLabel, signingInLine, type Say } from "../../account/words";
import { BodyText, Label, PrimaryButton, SearchField, SecondaryButton, TitledSection } from "../../kit/chrome";
import { useUiScale } from "../../../ui/ui-scale";
import { useWords } from "../../../ui/words";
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
  const s = useUiScale();
  const w = useWords();
  const [code, setCode] = useState("");
  // Enter in the field and the button do the same: finish with the code that is typed, when there is one and nothing else is under way.
  const finish = () => {
    if (!busy && code.trim() !== "") onCode(code);
  };
  if (state.kind === "signing-in") {
    return (
      <TitledSection title={w.acctTitle} testID="app-settings-online-row">
        <BodyText>{state.returnKind === "poll" ? codeWaitingLine(state.provider, state.adding, w) : signingInLine(state.provider, state.adding, w)}</BodyText>
        {/* The desktop's page stays where it is: the player types the code the browser's page shows. The web app and the phone are brought back with the code in the address. */}
        {state.returnKind === "poll" ? (
          <>
            <SearchField search={false} value={code} onChangeText={setCode} placeholder={w.acctCodePlaceholder} testID="app-settings-online-code" accessibilityLabel={w.acctCodeLabel} accessibilityHint="Type the code the browser shows" minWidth={160} onSubmit={finish} />
            {/* A wrong code is said right under the field it concerns, in body size. */}
            <Said said={said} body />
            <PrimaryButton label={w.acctCodeButton} testID="app-settings-online-code-go" accessibilityHint="Finishes the sign-in with the code" disabled={busy || code.trim() === ""} onPress={finish} />
          </>
        ) : null}
        <SecondaryButton label={w.acctCancel} tone="bone" testID="app-settings-online-cancel" accessibilityHint="Stops the sign-in" disabled={busy} onPress={onCancel} />
        {state.returnKind === "poll" ? null : <Said said={said} />}
      </TitledSection>
    );
  }
  return (
    <TitledSection title={w.acctTitle} testID="app-settings-online-row">
      {state.kind === "ended" ? <Label testID="app-settings-online-ended">{w.acctEndedLine}</Label> : null}
      <BodyText>{w.acctSignedOutLine}</BodyText>
      {/* Google is the lit button and Discord the secondary one: the file backup is a section of its own, so no button here has to be the quiet one. */}
      <View style={{ gap: 8 * s }}>
        {PROVIDERS.map((provider, at) => {
          const props = { label: signInLabel(provider, w), testID: `app-settings-online-sign-in-${provider}`, accessibilityHint: "Opens the sign-in in your browser", disabled: busy, onPress: () => onSignIn(provider) };
          return at === 0 ? <PrimaryButton key={provider} {...props} /> : <SecondaryButton key={provider} {...props} tone="bone" />;
        })}
      </View>
      <Label>{w.acctPrivacyLine}</Label>
      <Said said={said} />
    </TitledSection>
  );
}
