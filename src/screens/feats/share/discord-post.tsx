// The share sheet's Post to the Discord server control and the feat sheet's Remove post (docs/design-system-feats.md, The share sheet). The one file of the feats screens that reads the account
// (src/screens/account/feat-post-use.ts; scripts/checks/account-contained.test.ts). The control says why it cannot post: not signed in or no Discord linked send the player to Settings, Saves; a Discord
// account that is not a member of the server gets the line and a link to the invite. The first post asks first (post-confirm.tsx). Nothing here is drawn, read or sent while the account server is not live.
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { Linking, View } from "react-native";

import type { Look, SizeName } from "../../../campaign/feats/share/layout.ts";
import { postRequest, type PostOutcome, type PostWhy } from "../../../campaign/feats/share/post.ts";
import { announce } from "../../../ui/announce";
import { tickSent } from "../../../ui/haptics";
import { Text } from "../../../ui/text";
import { useTheme } from "../../../ui/theme";
import { usePosting } from "../../account/feat-post-use";
import { SecondaryButton, TextButton } from "../../kit/chrome";
import { INVITE_LABEL, INVITE_URL, LINK_LABEL, OPEN_POST_LABEL, OPEN_POST_SPOKEN, POST_LABEL, POSTING_LABEL, REMOVE_LABEL, REMOVING_LABEL, REPLACE_LABEL, SETTINGS_HINT, SIGN_IN_LABEL, nameWords, postedSaid, removeSaid } from "./discord-words";
import { PostConfirm } from "./post-confirm";
import { postPreview } from "./post-preview";
import type { Sharing } from "./share-fields";
import type { Drawn } from "./use-drawn-card";

type Busy = "posting" | "removing" | null;

const openLink = (url: string): void => {
  Linking.openURL(url).catch(() => undefined);
};
const openInvite = (): void => openLink(INVITE_URL);

/** Whether a refusal says the account cannot post at all until the player changes it in Settings. */
const sendsToSettings = (why: PostWhy): boolean => why === "not-signed-in" || why === "no-discord";

/**
 * The control's pieces for a share panel: the question before the first post (`confirm`, shown in the panel's place while it is not null), the capsule (`button`) and the text buttons beside Copy text (`extras`: Remove post
 * for a live post, See the post for a post this sheet just made, the invite for a refused member). `say` writes the panel's status line and announces it; `onLeave` closes the sheet before Settings opens. `size` and `drawn` are the panel's size and
 * its drawing, which the question's preview reuses when it is the card the post sends (post-preview.ts).
 */
export function useDiscordPost({ fields, rows, look, size, drawn, say, onLeave, maxHeight }: { fields: Sharing | null; rows: boolean; look: Look; size: SizeName; drawn: Drawn; say: (words: string) => void; onLeave: () => void; maxHeight: number }): {
  confirm: ReactNode;
  button: ReactNode;
  extras: ReactNode;
} {
  const night = useTheme() !== "light";
  const router = useRouter();
  // A game card and a family card have no post: the server takes a feat or an achievement only, so nothing is read for them.
  const posting = usePosting(fields?.post.id ?? "", true, fields !== null);
  const [busy, setBusy] = useState<Busy>(null);
  const [asking, setAsking] = useState(false);
  // What the server said last: a refusal that changes the control until the next post.
  const [refused, setRefused] = useState<PostWhy | null>(null);
  // The address of the post this sheet just made, for See the post; gone with a remove or the next post.
  const [link, setLink] = useState<string | null>(null);
  const { standing } = posting;
  if (standing === null || fields === null) return { confirm: null, button: null, extras: null };
  const settle = (outcome: PostOutcome) => {
    say(postedSaid(outcome));
    if (outcome.kind === "posted") tickSent();
    setLink(outcome.kind === "posted" ? outcome.url : null);
    setRefused(outcome.kind === "refused" ? outcome.why : null);
    // A refusal for the session may mean it ended: the record says which.
    if (outcome.kind === "refused") void posting.reread();
  };
  const send = () => {
    setBusy("posting");
    setRefused(null);
    setLink(null);
    posting.post(postRequest(fields.post, rows, look)).then((outcome) => {
      setBusy(null);
      settle(outcome);
    });
  };
  const confirmed = () => {
    setAsking(false);
    void posting.confirm();
    send();
  };
  const leave = () => {
    onLeave();
    router.push({ pathname: "/settings/[category]", params: { category: "saves" } });
  };
  const remove = () => {
    setBusy("removing");
    posting.remove(fields.post.id).then((outcome) => {
      setBusy(null);
      say(removeSaid(outcome));
      if (outcome.kind === "removed") setLink(null);
      if (outcome.kind === "refused") void posting.reread();
    });
  };
  const toSettings = standing === "signed-out" || standing === "no-discord" || (refused !== null && sendsToSettings(refused));
  const noDiscord = standing === "no-discord" || refused === "no-discord";
  const label = busy === "posting" ? POSTING_LABEL : toSettings ? (noDiscord ? LINK_LABEL : SIGN_IN_LABEL) : posting.live ? REPLACE_LABEL : POST_LABEL;
  const button = (
    <SecondaryButton
      testID="share-discord"
      label={label}
      paper={!night}
      tone={night ? "accent" : "bone"}
      disabled={busy !== null}
      {...(toSettings ? { accessibilityHint: SETTINGS_HINT } : {})}
      onPress={toSettings ? leave : posting.confirmed ? send : () => setAsking(true)}
    />
  );
  const extras = (
    <>
      {link !== null && posting.live ? <TextButton testID="share-discord-open" label={OPEN_POST_LABEL} accessibilityLabel={OPEN_POST_SPOKEN} tone={night ? "accent" : "ink"} onPress={() => openLink(link)} /> : null}
      {posting.live ? <TextButton testID="share-remove-post" label={busy === "removing" ? REMOVING_LABEL : REMOVE_LABEL} tone={night ? "accent" : "ink"} disabled={busy !== null} onPress={remove} /> : null}
      {refused === "not-member" ? <TextButton testID="share-discord-invite" label={INVITE_LABEL} tone={night ? "accent" : "ink"} onPress={openInvite} /> : null}
    </>
  );
  // The preview shows the card the post sends: the Post size, in the look and with the game the post sends.
  const confirm = asking ? <PostConfirm name={nameWords(posting.name)} preview={postPreview(fields, rows, look, size, drawn)} onPost={confirmed} onCancel={() => setAsking(false)} maxHeight={maxHeight} /> : null;
  return { confirm, button, extras };
}

/** Remove post on a feat's sheet, under Share, while the feat has a live post. Never blocks the sheet: it shows when the live posts are known, and not at all signed out or with no Discord linked. */
export function RemovePost({ id, night }: { id: string; night: boolean }): ReactNode {
  const posting = usePosting(id, true);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  if (!posting.live && said === "") return null;
  const remove = () => {
    setBusy(true);
    posting.remove(id).then((outcome) => {
      const words = removeSaid(outcome);
      setBusy(false);
      setSaid(words);
      announce(words);
    });
  };
  return (
    <View className="items-center">
      {posting.live ? <TextButton testID="feat-remove-post" label={busy ? REMOVING_LABEL : REMOVE_LABEL} accessibilityLabel="Remove the post from the Discord server" tone={night ? "accent" : "ink"} disabled={busy} onPress={remove} /> : null}
      {said === "" ? null : (
        <Text testID="feat-remove-said" className={`text-center text-label ${night ? "text-muted" : "text-inkMuted"}`}>
          {said}
        </Text>
      )}
    </View>
  );
}
