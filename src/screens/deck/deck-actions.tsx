// The actions Manage shows under each deck of the deck list (docs/design-system.md, Decks): Duplicate, Copy text, Move to list, Delete (Reset on a
// starter) and Move up / Move down, or the second tap a delete or a reset waits on.
import { View } from "react-native";

import { TextButton } from "../kit/chrome";
import { AskInPlace } from "../kit/ask-in-place";
import type { SavedDeck } from "./store";
import { useWords } from "../../ui/words";

// What waits on a second tap in Manage: a delete, or putting a starter back to its printed list.
export type Asking = { id: string; action: "delete" | "reset" } | null;

export function DeckActions({
  deck,
  starter,
  asking,
  onAsk,
  onCancel,
  canMove,
  onMove,
  onDuplicate,
  onCopy,
  onList,
  onDelete,
  onReset,
}: {
  deck: SavedDeck;
  starter: boolean;
  asking: Asking;
  onAsk: (action: "delete" | "reset") => void;
  onCancel: () => void;
  // Move up / Move down for a deck that can be reordered (WCAG 2.5.7: the drag has a single-pointer way); undefined when reorder is off.
  canMove?: { up: boolean; down: boolean };
  onMove?: (direction: "up" | "down") => void;
  onDuplicate: () => void;
  onCopy: () => void;
  // Opens the Move to list sheet for the deck (move-to-list.tsx).
  onList: () => void;
  onDelete: () => void;
  onReset: () => void;
}) {
  const w = useWords();
  if (asking?.id === deck.id) {
    const reset = asking.action === "reset";
    return (
      <AskInPlace
        testID={`deck-confirm-${deck.id}`}
        className="px-3 py-2"
        sentence={reset ? w.dkAskReset({ name: deck.name }) : w.dkAskDelete({ name: deck.name })}
        confirm={{
          label: reset ? w.dkReset : w.dkDeleteForGood,
          testID: `deck-confirm-yes-${deck.id}`,
          accessibilityLabel: reset ? w.a11yResetPrinted({ name: deck.name }) : w.a11yDeleteForGoodNamed({ name: deck.name }),
          onPress: reset ? onReset : onDelete,
        }}
        keep={{ testID: `deck-confirm-no-${deck.id}`, accessibilityLabel: w.a11yKeepNamed({ name: deck.name }), onPress: onCancel }}
      />
    );
  }
  return (
    <View className="flex-row flex-wrap">
      <TextButton label={w.dkDuplicate} testID={`deck-duplicate-${deck.id}`} tone="accent" accessibilityLabel={w.a11yDuplicate({ name: deck.name })} onPress={onDuplicate} />
      <TextButton label={w.dkCopyText} testID={`deck-copy-${deck.id}`} tone="accent" accessibilityLabel={w.a11yCopyAsText({ name: deck.name })} onPress={onCopy} />
      <TextButton label={w.dkMoveToList} testID={`deck-list-move-${deck.id}`} tone="accent" accessibilityLabel={w.a11yMoveToList({ name: deck.name })} onPress={onList} />
      {starter ? (
        <TextButton label={w.dkReset} testID={`deck-reset-${deck.id}`} accessibilityLabel={w.a11yResetPrinted({ name: deck.name })} onPress={() => onAsk("reset")} />
      ) : (
        <TextButton label={w.dkDelete} testID={`deck-delete-${deck.id}`} tone="danger" accessibilityLabel={w.a11yDeleteNamed({ name: deck.name })} onPress={() => onAsk("delete")} />
      )}
      {/* Fixed slots: the first deck's Move up and the last deck's Move down are drawn disabled, so a repeat tap never lands on the other move. */}
      {onMove && canMove ? <TextButton label={w.dkMoveUp} testID={`deck-move-up-${deck.id}`} accessibilityLabel={w.a11yMoveDeckUp({ name: deck.name })} disabled={!canMove.up} onPress={() => onMove("up")} /> : null}
      {onMove && canMove ? <TextButton label={w.dkMoveDown} testID={`deck-move-down-${deck.id}`} accessibilityLabel={w.a11yMoveDeckDown({ name: deck.name })} disabled={!canMove.down} onPress={() => onMove("down")} /> : null}
    </View>
  );
}
