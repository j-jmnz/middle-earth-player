// The invite page of a phone's browser (docs/design-system.md, Online play; docs/plans/online-multiplayer.md, 9, Invite link): the invite's eyebrow, a title, what the link says, one row for the table, and in the bar Open in the app (the app's
// own scheme, which opens the same table on Android and iOS) and Play in the browser (the waiting room, as an invite link opens it elsewhere). The page reads the table's scenario, difficulty, host name and heroes from the account server with no sign-in (preview); when that read fails it shows a private table row.
// The choice is held by the caller for this visit only.
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { inviteAppLink } from "../../campaign/online";
import { previewTable } from "../account/api";
import type { TablePreview } from "../account/answers-lobby";
import { deviceIo } from "../account/device-io";
import { HeroTrio } from "../art/hero-trio";
import { scenarioName } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { heroFace } from "../art/hero-tile";
import { deckFaces } from "../deck/store";
import { ActionBar, BodyText, Eyebrow, Label, Panel, PrimaryButton, Screen, ScreenTitle, SecondaryButton } from "../kit/chrome";
import { Text } from "../../ui/text";
import { invitePageLine, inviteRowLine } from "./words";
import { useWords } from "../../ui/words";

/** Opens the app's scheme from the browser. A page with no `location` does nothing. */
function openScheme(link: string): void {
  (globalThis as { location?: { assign(url: string): void } }).location?.assign(link);
}

/** Asks the account server what the table is, with no sign-in (docs/architecture.md, Accounts, Invite preview). Null until it answers and when it cannot: the page then shows the private table row. */
function usePreview(code: string): TablePreview | null {
  const [preview, setPreview] = useState<TablePreview | null>(null);
  useEffect(() => {
    let current = true;
    void previewTable(deviceIo(), code).then((answer) => {
      if (current && answer.ok) setPreview(answer.value);
    });
    return () => {
      current = false;
    };
  }, [code]);
  return preview;
}

export function InvitePage({ code, onBrowser }: { code: string; onBrowser: () => void }) {
  const w = useWords();
  const [tried, setTried] = useState(false);
  const preview = usePreview(code);
  const { catalog } = useDatabases();
  const faces = useMemo(() => deckFaces(catalog, preview?.heroes ?? []), [catalog, preview]);
  return (
    <Screen testID="online-invite-page">
      <View className="mt-6 flex-1">
        <Eyebrow>{preview ? w.onInvitePageEyebrowRead : w.onInvitePageEyebrow}</Eyebrow>
        <View className="mt-3">
          <ScreenTitle>{preview ? scenarioName(preview.scenarioId) : w.onInvitePageTitle}</ScreenTitle>
        </View>
        <BodyText tone="muted" className="mt-3" testID="online-invite-page-line">
          {preview ? invitePageLine(preview.hostName, w) : w.onInvitePageLine}
        </BodyText>
        {preview ? (
          <Panel className="mt-4 flex-row items-center justify-between gap-3" testID="online-invite-page-row">
            <View className="min-w-0 flex-1">
              <Text className="font-display text-title text-bone">{preview.hostName}</Text>
              <Label className="mt-1">{inviteRowLine(preview.difficulty, preview.threat, preview.startingResources)}</Label>
            </View>
            <HeroTrio heroes={preview.heroes.map((hero) => heroFace(faces, hero))} />
          </Panel>
        ) : (
          <Panel className="mt-4" testID="online-invite-page-row">
            <Text className="font-display text-title text-bone">{w.onInvitePageRow}</Text>
            <Label className="mt-1">{w.onInvitePageRowNote}</Label>
          </Panel>
        )}
        <View className="flex-1" />
        <BodyText tone="muted" className="mb-6" testID="online-invite-page-note">
          {tried ? w.onAppNotOpened : w.onInvitePageNote}
        </BodyText>
      </View>
      <ActionBar align="fill" testID="online-invite-page-bar">
        <PrimaryButton
          testID="online-invite-open-app"
          label={w.onOpenInApp}
          onPress={() => {
            setTried(true);
            openScheme(inviteAppLink(code));
          }}
        />
        <View className="mt-3">
          <SecondaryButton testID="online-invite-browser" label={w.onPlayInBrowser} onPress={onBrowser} />
        </View>
      </ActionBar>
    </Screen>
  );
}
