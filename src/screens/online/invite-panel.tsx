// The waiting room's invite section (docs/design-system.md, Online play, The invite): the message that goes with the link in a quiet panel, Share the invite as the one primary button, then Copy link. Share opens
// the system share sheet with the message (one sentence with the host's name, the scenario and the difficulty, then the link); where there is none it copies the link. Copy writes the clipboard. A toast says what happened. The
// link holds only the room's code (`<origin>/online/<code>`).
import { Share, View } from "react-native";

import { inviteLink } from "../../campaign/online";
import { BodyText, Panel, PrimaryButton, SecondaryButton, Section } from "../kit/chrome";
import { showToast } from "../kit/toast";
import { copyText } from "../table/clipboard";
import { Text } from "../../ui/text";
import { inviteOrigin } from "./invite-origin";
import { COPY_LINK, INVITE_NOTE, INVITE_TITLE, SHARE_INVITE, inviteMessage, inviteSentence } from "./invite/words";
import { LINK_COPIED, LINK_NOT_COPIED } from "./words";

async function copy(link: string): Promise<void> {
  showToast((await copyText(link)) ? LINK_COPIED : LINK_NOT_COPIED);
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

export function InvitePanel({ code, facts }: { code: string; facts: InviteFacts }) {
  const link = inviteLink(inviteOrigin(), code);
  return (
    <View testID="online-invite" className="mt-5">
      <Section title={INVITE_TITLE} />
      <BodyText tone="muted">{INVITE_NOTE}</BodyText>
      <Panel className="mt-3" testID="online-invite-message">
        <Text selectable testID="online-invite-sentence" className="text-body text-bone">
          {inviteSentence(facts.hostName, facts.scenario, facts.difficulty)}
        </Text>
        <Text selectable testID="online-invite-link" className="mt-1 text-body text-muted">
          {link}
        </Text>
      </Panel>
      <View className="mt-3">
        <PrimaryButton testID="online-invite-share" label={SHARE_INVITE} onPress={() => void share(inviteMessage(facts.hostName, facts.scenario, facts.difficulty, link), link)} />
      </View>
      <View className="mt-3">
        <SecondaryButton testID="online-invite-copy" label={COPY_LINK} onPress={() => void copy(link)} />
      </View>
    </View>
  );
}
