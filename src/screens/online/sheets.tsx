// The two sheets a player meets before a table opens (docs/design-system.md, Online play; docs/brief.md, Screens): the sign-in, with the account's own two providers (and, on the desktop, the code its browser page shows), and
// the display name. They sit on the paper sheet's frame, in the theme in force, and are shown only where online play is live. Every word is words.ts's or the account module's.
import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { PROVIDERS, type Provider } from "../account/facts";
import type { AccountIo } from "../account/io";
import { useSession } from "../account/session";
import { cancelSignIn } from "../account/sign-in-run";
import { CODE_BUTTON, CODE_LABEL, CODE_PLACEHOLDER, codeWaitingLine, signInLabel, type Say } from "../account/words";
import { PaperSheet, PrimaryButton, SecondaryButton, TextButton } from "../kit/chrome";
import { SheetModal } from "../kit/sheet-modal";
import { usePalette } from "../kit/palette-hook";
import { useTheme } from "../../ui/theme";
import { Text, TextInput } from "../../ui/text";
import { finishBriefingReturn, finishInviteReturn, signInFromBriefing, signInFromInvite, signInFromLobby, type ReturnChoices } from "./return";
import { suggestedName } from "./default-name";
import { saveName } from "./open-run";
import { NAME_BODY, NAME_FROM_DISCORD, NAME_LABEL, NAME_PLACEHOLDER, NAME_RULES, NAME_SAVE, NAME_SAVING, NAME_TITLE, SIGN_IN_BODY, SIGN_IN_CLOSE, SIGN_IN_INVITE_BODY, SIGN_IN_LOBBY_BODY, SIGN_IN_PRIVACY, SIGN_IN_TITLE } from "./words";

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
      closeLabel={SIGN_IN_CLOSE}
      testID="online-sign-in-sheet"
      title={SIGN_IN_TITLE}
      footer={
        <View className="mt-3 items-center">
          <TextButton testID="online-sign-in-close" label={SIGN_IN_CLOSE} tone={night ? "accent" : "ink"} disabled={busy} onPress={() => void cancel()} />
        </View>
      }
    >
      <Text className={`text-body ${night ? "text-bone" : "text-ink"}`}>{purpose.kind === "briefing" ? SIGN_IN_BODY : purpose.kind === "lobby" ? SIGN_IN_LOBBY_BODY : SIGN_IN_INVITE_BODY}</Text>
      {waiting ? (
        <View className="mt-4 gap-3">
          <Text className={`text-body ${night ? "text-bone" : "text-ink"}`}>{codeWaitingLine(waiting.provider, waiting.adding)}</Text>
          <PaperField value={code} onChange={setCode} label={CODE_LABEL} placeholder={CODE_PLACEHOLDER} testID="online-sign-in-code" onSubmit={() => void finish()} />
          <PrimaryButton testID="online-sign-in-code-go" label={CODE_BUTTON} surface={night ? "night" : "paper"} disabled={busy || code.trim() === ""} onPress={() => void finish()} />
        </View>
      ) : (
        <View className="mt-4 gap-2">
          {PROVIDERS.map((provider, at) => {
            const props = { label: signInLabel(provider), testID: `online-sign-in-${provider}`, disabled: busy, onPress: () => void start(provider) };
            return at === 0 ? <PrimaryButton key={provider} {...props} surface={night ? "night" : "paper"} /> : <SecondaryButton key={provider} {...props} paper={!night} />;
          })}
          <Text className={`mt-1 text-label ${night ? "text-muted" : "text-inkMuted"}`}>{SIGN_IN_PRIVACY}</Text>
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
    setSay({ text: NAME_SAVING, failed: false });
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
      closeLabel={SIGN_IN_CLOSE}
      testID="online-name-sheet"
      title={NAME_TITLE}
      footer={
        <View className="mt-3">
          <PrimaryButton testID="online-name-save" label={NAME_SAVE} surface={night ? "night" : "paper"} disabled={busy || name.trim() === ""} onPress={() => void save()} />
          <View className="mt-1 items-center">
            <TextButton testID="online-name-close" label={SIGN_IN_CLOSE} tone={night ? "accent" : "ink"} disabled={busy} onPress={onClose} />
          </View>
        </View>
      }
    >
      <Text className={`text-body ${night ? "text-bone" : "text-ink"}`}>{NAME_BODY}</Text>
      <View className="mt-4 gap-2">
        <PaperField value={name} onChange={setTyped} label={NAME_LABEL} placeholder={NAME_PLACEHOLDER} testID="online-name-field" onSubmit={() => void save()} />
        {suggestion !== null && name === suggestion ? (
          <Text testID="online-name-from-discord" className={`text-label ${night ? "text-muted" : "text-inkMuted"}`}>
            {NAME_FROM_DISCORD}
          </Text>
        ) : null}
        <Text className={`text-label ${night ? "text-muted" : "text-inkMuted"}`}>{NAME_RULES}</Text>
      </View>
      <Said say={say} night={night} />
    </Sheet>
  );
}
