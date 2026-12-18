// The Online play page of Settings (docs/design-system.md, Online play; docs/plans/online-multiplayer.md, 10): the online table's rows of this device (`rows`: Table chat, the preview, the other player's marks and their colour, the view of
// their area), shown signed in or not, then the display name with Change, and the players the account blocked, each with Unblock. The page asks the account server for
// the profile and the list when it shows, and draws only while a player is signed in; a signed-out player is told where to sign in. Nothing is sent before the page shows.
import { useEffect, useState, type ReactNode } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";

import type { BlockedPlayer } from "../../account/answers-lobby";
import { listBlocks, putRemind, readProfile, readRemind, unblockPlayer, type RemindSetting } from "../../account/api";
import { BodyText, Label, Panel, PrimaryButton, SecondaryButton, SettingSwitch, Section, TextButton } from "../../kit/chrome";
import { useUiScale } from "../../../ui/ui-scale";
import { listRetry, nameRow } from "./name-row";
import { NameSheet } from "../sheets";
import { useOnlineAccount } from "../use-account";
import { dayLabel } from "../when";
import { blockedOn, unblockHint } from "./words";
import { TellOpenSwitch } from "../tell/switch";
import { useWords } from "../../../ui/words";

type Asked = "asking" | "done";

/** The online table's own rows lead the page, so a player who is not signed in can set them too. */
const TABLE_ROWS = "Online table";
const ACCOUNT_ROWS = "Account";

export function OnlineSettingsPage({ rows }: { rows: ReactNode }) {
  const w = useWords();
  const s = useUiScale();
  const { io, state } = useOnlineAccount();
  const signedIn = state.kind === "signed-in";
  const [name, setName] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<BlockedPlayer[]>([]);
  const [remind, setRemind] = useState<RemindSetting | null>(null);
  const [remindFailed, setRemindFailed] = useState(false);
  const [asked, setAsked] = useState<Asked>("asking");
  // What did not load, each on its own: the profile, the blocked list and the reminder setting.
  const [lost, setLost] = useState({ name: false, blocks: false, remind: false });
  const [unblockFailed, setUnblockFailed] = useState(false);
  const router = useRouter();
  const [sheet, setSheet] = useState(false);
  const [round, setRound] = useState(0);
  const [today] = useState(() => Date.now());

  useEffect(() => {
    if (!signedIn) return;
    let current = true;
    void Promise.all([readProfile(io), listBlocks(io), readRemind(io)]).then(([profile, list, setting]) => {
      if (!current) return;
      if (profile.ok) setName(profile.value.displayName);
      if (list.ok) setBlocks(list.value);
      if (setting.ok) setRemind(setting.value);
      setLost({ name: !profile.ok, blocks: !list.ok, remind: !setting.ok });
      setAsked("done");
    });
    return () => {
      current = false;
    };
  }, [io, signedIn, round]);

  async function unblock(player: BlockedPlayer): Promise<void> {
    const done = await unblockPlayer(io, player.publicId);
    setUnblockFailed(!done.ok);
    if (done.ok) setBlocks((now) => now.filter((each) => each.publicId !== player.publicId));
  }

  // The switch is kept on the account server: it shows the new value at once and goes back when the server does not take it.
  async function changeRemind(on: boolean): Promise<void> {
    if (remind === null) return;
    setRemind({ ...remind, on });
    setRemindFailed(false);
    const done = await putRemind(io, on);
    if (done.ok) setRemind(done.value);
    else {
      setRemind(remind);
      setRemindFailed(true);
    }
  }

  if (!signedIn) {
    return (
      <View testID="app-settings-page-online" style={{ gap: 4 * s }}>
        <Section title={TABLE_ROWS} />
        {rows}
        <Section title={ACCOUNT_ROWS} />
        <BodyText tone="muted" testID="app-settings-online-signed-out">
          {w.onBlSettingsSignIn}
        </BodyText>
        <View className="mt-2 items-start">
          <PrimaryButton testID="app-settings-online-sign-in" label={w.onBlSettingsSignInButton} onPress={() => router.push({ pathname: "/settings/[category]", params: { category: "saves" } })} />
        </View>
      </View>
    );
  }
  const row = nameRow(name, lost.name);
  return (
    <View testID="app-settings-page-online" style={{ gap: 4 * s }}>
      <Section title={TABLE_ROWS} />
      {rows}
      <Section title={w.onBlDisplayNameRow} />
      <Panel className="flex-row items-center justify-between gap-3">
        <BodyText testID="app-settings-online-name" {...(row.danger ? { tone: "danger" as const } : {})}>
          {row.text}
        </BodyText>
        {row.action === "change" ? <SecondaryButton tight testID="app-settings-online-change" label={w.onBlNameChange} onPress={() => setSheet(true)} /> : <SecondaryButton tight testID="app-settings-online-name-retry" label={w.onBlSettingsRetry} onPress={() => setRound((now) => now + 1)} />}
      </Panel>
      {lost.remind ? (
        <Label tone="danger" testID="app-settings-online-remind-lost">
          {w.onBlRemindNotLoaded}
        </Label>
      ) : null}
      {remind !== null ? (
        <>
          <SettingSwitch
            roomy
            testID="app-settings-online-remind"
            label={w.onReRemindSetting}
            detail={remind.discord ? w.onReRemindSettingDetail : w.onReRemindSettingNoDiscord}
            value={remind.on}
            dim={!remind.discord}
            onChange={(on) => void changeRemind(on)}
          />
          {remindFailed ? (
            <Label tone="danger" testID="app-settings-online-remind-failed">
              {w.onReRemindSettingFailed}
            </Label>
          ) : null}
        </>
      ) : null}
      <TellOpenSwitch testID="app-settings-online-tell-open" />
      <Section title={w.onBlBlockedTitle} />
      {lost.blocks ? (
        <Label tone="danger" testID="app-settings-online-failed">
          {w.onBlBlocksFailed}
        </Label>
      ) : null}
      {unblockFailed ? (
        <Label tone="danger" testID="app-settings-online-unblock-failed">
          {w.onBlUnblockFailed}
        </Label>
      ) : null}
      {listRetry(lost) ? <TextButton testID="app-settings-online-retry" label={w.onBlSettingsRetry} tone="accent" onPress={() => setRound((now) => now + 1)} /> : null}
      {asked === "done" && !lost.blocks && blocks.length === 0 ? <Label testID="app-settings-online-none">{w.onBlNoBlocks}</Label> : null}
      {blocks.map((player) => (
        <Panel key={player.publicId} testID={`app-settings-online-block-${player.publicId}`} className="min-h-touch flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1">
            <BodyText>{player.displayName ?? w.onBlNoNameYet}</BodyText>
            <Label>{blockedOn(dayLabel(player.blockedAt, today), w)}</Label>
          </View>
          <SecondaryButton tight testID={`app-settings-online-unblock-${player.publicId}`} label={w.onBlUnblock} accessibilityHint={unblockHint(player.displayName ?? w.onBlNoNameYet, w)} onPress={() => void unblock(player)} />
        </Panel>
      ))}
      <NameSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        io={io}
        onSaved={() => {
          setSheet(false);
          setRound((now) => now + 1);
        }}
      />
    </View>
  );
}
