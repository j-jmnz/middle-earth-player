// The two sheets a player meets before a table opens (docs/design-system.md, Online play; docs/brief.md, Screens): the sign-in, with the account's own two providers (and, on the desktop, the code its browser page shows), and
// the display name. They sit on the paper sheet's frame, in the theme in force, and are shown only where online play is live. Every word is words.ts's or the account module's.
import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { PROVIDERS, type Provider } from "../account/facts";
import type { AccountIo } from "../account/io";
import { useSession } from "../account/session";
import { cancelSignIn } from "../account/sign-in-run";
import { codeWaitingLine, signInLabel, type Say } from "../account/words";
import { PaperSheet, PrimaryButton, SecondaryButton, TextButton } from "../kit/chrome";
import { SheetModal } from "../kit/sheet-modal";
import { usePalette } from "../kit/palette-hook";
import { useTheme } from "../../ui/theme";
import { Text, TextInput } from "../../ui/text";
import { finishBriefingReturn, finishInviteReturn, signInFromBriefing, signInFromInvite, signInFromLobby, type ReturnChoices } from "./return";
import { suggestedName } from "./default-name";
import { saveName } from "./open-run";
import { useWords } from "../../ui/words";

/** Where a sign-in comes back to: a briefing (with the choices it keeps) or an invite's waiting room. */
export type SignInPurpose = { kind: "briefing"; scenarioId: string; keep: () => ReturnChoices } | { kind: "invite"; code: string } | { kind: "lobby" };

export function Sheet({ visible, onClose, closeLabel, testID, title, footer, children }: { visible: boolean; onClose: () => void; closeLabel: string; testID: string; title: string; footer?: ReactNode; children: ReactNode }) {
  const night = useNight();
  if (!visible) return null;
  return (
    <SheetModal visible onRequestClose={onClose} scrimLabel={closeLabel}>
      <View testID={testID} collapsable={false}>
        <PaperSheet title={title} night={night} {...(footer ? { footer } : {})}>
          {children}
        </PaperSheet>
      </View>
    </SheetModal>
  );
}

/** Whether the sheets are drawn dark: on the Dark and Mordor themes. */
export const useNight = (): boolean => useTheme() !== "light";

function Said({ say, night }: { say: Say | null; night: boolean }) {
  if (!say) return null;
  return (
    <Text testID="online-sheet-said" className={`mt-3 text-body ${say.failed ? "text-danger" : night ? "text-muted" : "text-inkMuted"}`}>
      {say.text}
    </Text>
  );
}

/** The sign-in sheet. The web app and the phone leave for the provider's page and come back with the claim in the address (the screen takes it); the desktop's page stays and the code its browser shows is typed here. */
export function SignInSheet({ visible, onClose, io, purpose, onSignedIn }: { visible: boolean; onClose: () => void; io: AccountIo; purpose: SignInPurpose; onSignedIn: (choices: ReturnChoices | null) => void }) {
  const w = useWords();
  const night = useNight();
  const state = useSession((current) => current);
  const [say, setSay] = useState<Say | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const waiting = state.kind === "signing-in" && state.returnKind === "poll" ? state : null;

  async function start(provider: Provider): Promise<void> {
    setBusy(true);
    setSay(purpose.kind === "briefing" ? await signInFromBriefing(io, provider, purpose.scenarioId, purpose.keep()) : purpose.kind === "lobby" ? await signInFromLobby(io, provider) : await signInFromInvite(io, provider, purpose.code));
    setBusy(false);
  }
  async function finish(): Promise<void> {
    if (busy || code.trim() === "") return;
    setBusy(true);
    if (purpose.kind === "briefing") {
      const done = await finishBriefingReturn(io, code.trim(), purpose.scenarioId);
      setSay(done.say);
      if (!done.say) onSignedIn(done.choices);
    } else {
      const done = await finishInviteReturn(io, code.trim());
      setSay(done);
      if (!done?.failed) onSignedIn(null);
    }
    setBusy(false);
  }
  async function cancel(): Promise<void> {
    if (waiting) await cancelSignIn(io);
    setSay(null);
    setCode("");
    onClose();
  }

  return (
    <Sheet
      visible={visible}
      onClose={() => void cancel()}
      closeLabel={w.onSignInClose}
      testID="online-sign-in-sheet"
      title={w.onSignInTitle}
      footer={
        <View className="mt-3 items-center">
          <TextButton testID="online-sign-in-close" label={w.onSignInClose} tone={night ? "accent" : "ink"} disabled={busy} onPress={() => void cancel()} />
        </View>
      }
    >
      <Text className={`text-body ${night ? "text-bone" : "text-ink"}`}>{purpose.kind === "briefing" ? w.onSignInBody : purpose.kind === "lobby" ? w.onSignInLobbyBody : w.onSignInInviteBody}</Text>
      {waiting ? (
        <View className="mt-4 gap-3">
          <Text className={`text-body ${night ? "text-bone" : "text-ink"}`}>{codeWaitingLine(waiting.provider, waiting.adding)}</Text>
          <PaperField value={code} onChange={setCode} label={w.acctCodeLabel} placeholder={w.acctCodePlaceholder} testID="online-sign-in-code" onSubmit={() => void finish()} />
          <PrimaryButton testID="online-sign-in-code-go" label={w.acctCodeButton} surface={night ? "night" : "paper"} disabled={busy || code.trim() === ""} onPress={() => void finish()} />
        </View>
      ) : (
        <View className="mt-4 gap-2">
          {PROVIDERS.map((provider, at) => {
            const props = { label: signInLabel(provider), testID: `online-sign-in-${provider}`, disabled: busy, onPress: () => void start(provider) };
            return at === 0 ? <PrimaryButton key={provider} {...props} surface={night ? "night" : "paper"} /> : <SecondaryButton key={provider} {...props} paper={!night} />;
          })}
          <Text className={`mt-1 text-label ${night ? "text-muted" : "text-inkMuted"}`}>{w.onSignInPrivacy}</Text>
        </View>
      )}
      <Said say={say} night={night} />
    </Sheet>
  );
}

// A text field on the sheet's paper: the sheet's own ink, a faint wash, the label said to a screen reader.
export function PaperField({ value, onChange, label, placeholder, testID, onSubmit }: { value: string; onChange: (text: string) => void; label: string; placeholder: string; testID: string; onSubmit: () => void }) {
  const night = useNight();
  const palette = usePalette();
  return (
    <TextInput
      testID={testID}
      value={value}
      onChangeText={onChange}
      onSubmitEditing={onSubmit}
      returnKeyType="done"
      placeholder={placeholder}
      placeholderTextColor={night ? palette.faint : palette.inkMuted}
      accessibilityLabel={label}
      autoCorrect={false}
      autoCapitalize="none"
      className={`min-h-touch rounded-control px-4 text-body ${night ? "bg-raised text-bone" : "bg-inkLine/20 text-ink"}`}
    />
  );
}

/** The display name step: a text field, the rules under it and the account server's own refusals in the words of words.ts. */
export function NameSheet({ visible, onClose, io, onSaved }: { visible: boolean; onClose: () => void; io: AccountIo; onSaved: () => void }) {
  const w = useWords();
  const night = useNight();
  // The field opens with the player's Discord name, fitted to the rules, until they type; nothing is saved before Save name.
  const suggestion = useSession(suggestedName);
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? suggestion ?? "";
  const [say, setSay] = useState<Say | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(): Promise<void> {
    if (busy || name.trim() === "") return;
    setBusy(true);
    setSay({ text: w.onNameSaving, failed: false });
    const saved = await saveName(io, name);
    setBusy(false);
    if (saved.ok) {
      setSay(null);
      onSaved();
    } else setSay({ text: saved.text, failed: true });
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      closeLabel={w.onSignInClose}
      testID="online-name-sheet"
      title={w.onNameTitle}
      footer={
        <View className="mt-3">
          <PrimaryButton testID="online-name-save" label={w.onNameSave} surface={night ? "night" : "paper"} disabled={busy || name.trim() === ""} onPress={() => void save()} />
          <View className="mt-1 items-center">
            <TextButton testID="online-name-close" label={w.onSignInClose} tone={night ? "accent" : "ink"} disabled={busy} onPress={onClose} />
          </View>
        </View>
      }
    >
      <Text className={`text-body ${night ? "text-bone" : "text-ink"}`}>{w.onNameBody}</Text>
      <View className="mt-4 gap-2">
        <PaperField value={name} onChange={setTyped} label={w.onNameLabel} placeholder={w.onNamePlaceholder} testID="online-name-field" onSubmit={() => void save()} />
        {suggestion !== null && name === suggestion ? (
          <Text testID="online-name-from-discord" className={`text-label ${night ? "text-muted" : "text-inkMuted"}`}>
            {w.onNameFromDiscord}
          </Text>
        ) : null}
        <Text className={`text-label ${night ? "text-muted" : "text-inkMuted"}`}>{w.onNameRules}</Text>
      </View>
      <Said say={say} night={night} />
    </Sheet>
  );
}
