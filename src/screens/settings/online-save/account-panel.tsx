// The Account panel, the last panel of the Saves page and only while signed in (docs/design-system.md, Settings): the provider and label at the title's end, the other provider's button, Sign out with what
// it leaves, and Delete account and online save in the danger colour, whose question stands in its place.
import type { Provider } from "../../account/facts";
import { ACCOUNT_TITLE, accountNote, addLabel, DELETE_ACCOUNT, DELETE_CONFIRM, deleteAsk, signOutDetail, SIGN_OUT, type Place } from "../../account/words";
import { AskInPlace } from "../../kit/ask-in-place";
import { TilePanel, TileRow } from "../../kit/chrome";

type Props = {
  provider: Provider;
  label: string;
  place: Place;
  /** The provider whose button the panel offers, or null once both are added. */
  add: Provider | null;
  busy: boolean;
  deleting: boolean;
  onAdd: (provider: Provider) => void;
  onSignOut: () => void;
  onAskDelete: () => void;
  onKeepDelete: () => void;
  onDelete: () => void;
};

export function AccountPanel({ provider, label, place, add, busy, deleting, onAdd, onSignOut, onAskDelete, onKeepDelete, onDelete }: Props) {
  return (
    <TilePanel title={ACCOUNT_TITLE} right={accountNote(provider, label)} testID="app-settings-account">
      {add ? <TileRow label={addLabel(add)} chevron testID={`app-settings-online-add-${add}`} accessibilityHint="Opens the sign-in in your browser" disabled={busy} onPress={() => onAdd(add)} /> : null}
      <TileRow label={SIGN_OUT} detail={signOutDetail(place)} testID="app-settings-online-sign-out" accessibilityHint="Signs out. Your saves and the online save stay" disabled={busy} onPress={onSignOut} />
      {deleting ? (
        <AskInPlace testID="app-settings-online-delete-ask" sentence={deleteAsk(place)} confirm={{ label: DELETE_CONFIRM, testID: "app-settings-online-delete-confirm", accessibilityLabel: "Delete your account and the online save", onPress: onDelete }} keep={{ testID: "app-settings-online-delete-keep", accessibilityLabel: "Keep your account and the online save", onPress: onKeepDelete }} />
      ) : (
        <TileRow label={DELETE_ACCOUNT} tone="danger" testID="app-settings-online-delete" accessibilityHint="Asks before it deletes anything" disabled={busy} onPress={onAskDelete} />
      )}
    </TilePanel>
  );
}
