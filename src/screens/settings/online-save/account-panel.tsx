// The Account section, the last section of the Saves page and only while signed in (docs/design-system.md, Settings): the provider and label at the title's end, the other provider's row, Sign out with what
// it leaves, and Delete account and online save in the danger colour, whose question stands in its place. The sentence these rows leave is drawn at the section's foot (`said`), not two sections away.
import { useContext, useEffect, useEffectEvent } from "react";
import { View } from "react-native";

import type { Provider } from "../../account/facts";
import { accountNote, addLabel, deleteAsk, signOutDetail, type Place, type Say } from "../../account/words";
import { AskInPlace } from "../../kit/ask-in-place";
import { ListRow, TitledSection } from "../../kit/chrome";
import { useWords } from "../../../ui/words";
import { ScrollToEnd } from "../saves-scroll";
import { Said } from "./said";

type Props = {
  provider: Provider;
  label: string;
  place: Place;
  /** The provider whose row the section offers, or null once both are added. */
  add: Provider | null;
  busy: boolean;
  deleting: boolean;
  /** The sentence of the last control, when it was one of this section's; null otherwise. */
  said: Say | null;
  onAdd: (provider: Provider) => void;
  onSignOut: () => void;
  onAskDelete: () => void;
  onKeepDelete: () => void;
  onDelete: () => void;
};

export function AccountPanel({ provider, label, place, add, busy, deleting, said, onAdd, onSignOut, onAskDelete, onKeepDelete, onDelete }: Props) {
  const w = useWords();
  const toEnd = useContext(ScrollToEnd);
  const showEnd = useEffectEvent(toEnd);
  // The question opens under the rows at the foot of the page, below a phone's fold: the page scrolls to it once it is drawn.
  useEffect(() => {
    if (!deleting) return;
    const id = setTimeout(showEnd, 50);
    return () => clearTimeout(id);
  }, [deleting]);
  return (
    <TitledSection title={w.acctAccountTitle} right={accountNote(provider, label)} testID="app-settings-account">
      {/* ListRow leaves 6 pt under itself; the group takes the last one back, so the section ends at its last row. */}
      <View className="-mb-1.5">
        {add ? <ListRow label={addLabel(add, w)} testID={`app-settings-online-add-${add}`} accessibilityHint="Opens the sign-in in your browser" disabled={busy} onPress={() => onAdd(add)} /> : null}
        <ListRow label={w.acctSignOut} detail={signOutDetail(place, w)} chevron={false} testID="app-settings-online-sign-out" accessibilityHint="Signs out. Your saves and the online save stay" disabled={busy} onPress={onSignOut} />
        {deleting ? (
          <AskInPlace testID="app-settings-online-delete-ask" sentence={deleteAsk(place, w)} confirm={{ label: w.acctDeleteConfirm, testID: "app-settings-online-delete-confirm", accessibilityLabel: "Delete your account and the online save", onPress: onDelete }} keep={{ testID: "app-settings-online-delete-keep", accessibilityLabel: "Keep your account and the online save", onPress: onKeepDelete }} className="mb-1.5" />
        ) : (
          <ListRow label={w.acctDelete} tone="danger" chevron={false} testID="app-settings-online-delete" accessibilityHint="Asks before it deletes anything" disabled={busy} onPress={onAskDelete} />
        )}
      </View>
      <Said said={said} region="app-settings-account-said-region" />
    </TitledSection>
  );
}
