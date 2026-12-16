// The actions Manage shows under each deck of the deck list (docs/design-system.md, Decks): Duplicate, Copy text, Move to list, Delete (Reset on a
// starter) and Move up / Move down, or the second tap a delete or a reset waits on.
import { View } from "react-native";

import { TextButton } from "../kit/chrome";
import { AskInPlace } from "../kit/ask-in-place";
import type { SavedDeck } from "./store";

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
  if (asking?.id === deck.id) {
    const reset = asking.action === "reset";
    return (
      <AskInPlace
        testID={`deck-confirm-${deck.id}`}
        className="px-3 py-2"
        sentence={reset ? `Reset ${deck.name} to the printed list? You'll lose your changes.` : `Delete ${deck.name} for good? Playthroughs that used it keep their cards.`}
        confirm={{
          label: reset ? "Reset" : "Delete for good",
          testID: `deck-confirm-yes-${deck.id}`,
          accessibilityLabel: reset ? `Reset ${deck.name} to the printed list` : `Delete ${deck.name}, for good`,
          onPress: reset ? onReset : onDelete,
        }}
        keep={{ testID: `deck-confirm-no-${deck.id}`, accessibilityLabel: `Keep ${deck.name}`, onPress: onCancel }}
      />
    );
  }
  return (
    <View className="flex-row flex-wrap">
      <TextButton label="Duplicate" testID={`deck-duplicate-${deck.id}`} tone="accent" accessibilityLabel={`Duplicate ${deck.name}`} onPress={onDuplicate} />
      <TextButton label="Copy text" testID={`deck-copy-${deck.id}`} tone="accent" accessibilityLabel={`Copy ${deck.name} as text for RingsDB`} onPress={onCopy} />
      <TextButton label="Move to list" testID={`deck-list-move-${deck.id}`} tone="accent" accessibilityLabel={`Move ${deck.name} to a deck list`} onPress={onList} />
      {starter ? (
        <TextButton label="Reset" testID={`deck-reset-${deck.id}`} accessibilityLabel={`Reset ${deck.name} to the printed list`} onPress={() => onAsk("reset")} />
      ) : (
        <TextButton label="Delete" testID={`deck-delete-${deck.id}`} tone="danger" accessibilityLabel={`Delete ${deck.name}`} onPress={() => onAsk("delete")} />
      )}
      {/* Fixed slots: the first deck's Move up and the last deck's Move down are drawn disabled, so a repeat tap never lands on the other move. */}
      {onMove && canMove ? <TextButton label="Move up" testID={`deck-move-up-${deck.id}`} accessibilityLabel={`Move ${deck.name} up`} disabled={!canMove.up} onPress={() => onMove("up")} /> : null}
      {onMove && canMove ? <TextButton label="Move down" testID={`deck-move-down-${deck.id}`} accessibilityLabel={`Move ${deck.name} down`} disabled={!canMove.down} onPress={() => onMove("down")} /> : null}
    </View>
  );
}
