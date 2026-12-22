// The waiting room's invite section (docs/design-system.md, Online play, The invite): while the second seat is free, the message that goes with the link in a quiet panel, Share the invite (the screen's one primary unless the bar's
// I'm ready is it, then a secondary), then Copy link and Show code. Once the second seat is taken the section is the neutral Link and code with Copy link and Show code only. Share opens
// the system share sheet with the message (one sentence with the host's name, the scenario and the difficulty, then the link); where there is none it copies the link. Copy writes the clipboard. A toast says what happened. The
// link holds only the room's code (`<origin>/online/<code>`). Show code reveals the short code large (invite/short-code-panel.tsx).
import { useContext, useRef, useState } from "react";
import { Share, View } from "react-native";

import { inviteLink } from "../../campaign/online";
import { RevealContext, type ViewHandle } from "../briefing/parts";
import { BodyText, Panel, PrimaryButton, SecondaryButton, Section } from "../kit/chrome";
import { showToast } from "../kit/toast";
import { copyText } from "../table/clipboard";
import { Text } from "../../ui/text";
import { inviteOrigin } from "./invite-origin";
import { inviteMessage, inviteSentence } from "./invite/words";
import { ShortCodePanel } from "./invite/short-code-panel";
import { useSizeClass } from "../../ui/use-size-class";
import { wordsNow, useWords } from "../../ui/words";

async function copy(link: string): Promise<void> {
  showToast((await copyText(link)) ? wordsNow().onLinkCopied : wordsNow().onLinkNotCopied);
}

async function share(message: string, link: string): Promise<void> {
  const outcome = await Share.share({ message }).then(
    () => "shared",
    (error: unknown) => ((error as { name?: unknown } | null)?.name === "AbortError" ? "closed" : "failed"),
  );
  if (outcome === "failed") await copy(link);
}

/** What the invite says of the table: the host's name, the scenario's name and the difficulty's. */
export type InviteFacts = { hostName: string; scenario: string; difficulty: string };

/** `taken`: the second seat holds a player. `primary`: Share the invite is the screen's primary (the bar's I'm ready is not one). */
export function InvitePanel({ code, facts, taken, primary }: { code: string; facts: InviteFacts; taken: boolean; primary: boolean }) {
  const w = useWords();
  const link = inviteLink(inviteOrigin(), code);
  const [showing, setShowing] = useState(false);
  // The code opens under the buttons, maybe below the fold: the screen scrolls it into view when it shows and again when its size changes (the code arrives).
  const reveal = useContext(RevealContext);
  const codeBox = useRef<ViewHandle>(null);
  const halves = useSizeClass().size === "compact";
  return (
    <View testID="online-invite" className="mt-5">
      <Section title={taken ? w.onInLinkTitle : w.onInInviteTitle} />
      {taken ? null : (
        <>
          <BodyText tone="muted">{w.onInInviteNote}</BodyText>
          <Panel className="mt-3" testID="online-invite-message">
            <Text selectable testID="online-invite-sentence" className="text-body text-bone">
              {inviteSentence(facts.hostName, facts.scenario, facts.difficulty, w)}
            </Text>
            <Text selectable testID="online-invite-link" className="mt-1 text-body text-muted">
              {link}
            </Text>
          </Panel>
          <View className="mt-3">
            {primary ? (
              <PrimaryButton testID="online-invite-share" label={w.onInShareInvite} onPress={() => void share(inviteMessage(facts.hostName, facts.scenario, facts.difficulty, link, w), link)} />
            ) : (
              <SecondaryButton testID="online-invite-share" label={w.onInShareInvite} onPress={() => void share(inviteMessage(facts.hostName, facts.scenario, facts.difficulty, link, w), link)} />
            )}
          </View>
        </>
      )}
      {/* The pair shares the width in compact; outside it each is as wide as its words. */}
      <View className={halves ? "mt-3 flex-row gap-3" : "mt-3 flex-row flex-wrap gap-3"}>
        <View className={halves ? "flex-1" : undefined}>
          <SecondaryButton testID="online-invite-copy" label={w.onInCopyLink} onPress={() => void copy(link)} />
        </View>
        <View className={halves ? "flex-1" : undefined}>
          <SecondaryButton testID="online-invite-code" label={showing ? w.onInHideCode : w.onInShowCode} onPress={() => setShowing((now) => !now)} />
        </View>
      </View>
      {showing ? (
        <View ref={codeBox} onLayout={() => reveal(codeBox.current)}>
          <ShortCodePanel code={code} />
        </View>
      ) : null}
    </View>
  );
}
