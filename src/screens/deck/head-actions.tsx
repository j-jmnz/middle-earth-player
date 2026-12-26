// The Decks tab's own actions in its head (docs/design-system.md, Decks): Import and Manage as glass capsules, or on a small phone one More
// button that opens them, with New list while the player has no deck list, so the head stays one line. While managing, Done stands in the head at every size.
import { useRouter } from "expo-router";

import { HeadMoreButton, type RunMenuState } from "../campaign/run-menu";
import { PillButton } from "../kit/chrome";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";
import { useDeckLists } from "./deck-lists-store";

export function DeckHeadActions({ menu, decks, managing, onManage, onLists }: { menu: RunMenuState; decks: boolean; managing: boolean; onManage: () => void; onLists: () => void }) {
  const router = useRouter();
  const w = useWords();
  const { small } = useSizeClass();
  const lists = useDeckLists();
  const importDeck = () => router.push("/deck-import");
  const manage = managing ? { label: w.doneButton, accessibilityLabel: w.a11yDoneManaging } : { label: w.histManage, accessibilityLabel: w.a11yManageDecks };
  if (small && !managing) {
    const items = [
      { testID: "deck-import", label: w.dkImport, accessibilityLabel: w.a11yImportDeck, onPress: importDeck },
      ...(decks && lists.length === 0 ? [{ testID: "decks-new-list", label: w.dlsNewList, accessibilityLabel: w.dlsChipNewLabel, onPress: onLists }] : []),
      ...(decks ? [{ testID: "decks-manage", ...manage, onPress: onManage }] : []),
    ];
    return <HeadMoreButton testID="decks-more" label={w.runMoreFor({ name: w.tabDecks })} expanded={menu.open?.id === "decks"} onOpen={(anchor) => menu.show({ id: "decks", anchor, items })} />;
  }
  return (
    <>
      {small ? null : <PillButton testID="deck-import" label={w.dkImport} accessibilityLabel={w.a11yImportDeck} onPress={importDeck} />}
      {decks ? <PillButton testID="decks-manage" {...manage} onPress={onManage} /> : null}
    </>
  );
}
