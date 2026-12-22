import { useLocalSearchParams, useRouter } from "expo-router";

import { CardPool } from "../pool/card-pool-screen";
import { NavBar } from "../kit/chrome";
import { useDeckDraft } from "../deck/draft";
import { goBack } from "../nav/go-back";
import { useWords } from "../../ui/words";

// The pool the deck editor opens to add cards (`adding=1`). Browsing alone is the Cards tab.
export default function DeckPool() {
  const router = useRouter();
  const w = useWords();
  const params = useLocalSearchParams<{ adding?: string | string[]; type?: string | string[]; pack?: string | string[] }>();
  const adding = params.adding === "1" || (Array.isArray(params.adding) && params.adding[0] === "1");
  // An empty hero slot opens the pool on heroes; a subsection's Add on its type.
  const startType = typeof params.type === "string" && params.type.length > 0 ? params.type : null;
  // The Release order's New cards opens the pool on one step's new cards (src/screens/progression/step-pick.ts).
  const startPack = typeof params.pack === "string" && params.pack.length > 0 ? params.pack : null;
  const name = useDeckDraft((current) => current.name);
  const side = useDeckDraft((current) => current.target === "side");
  const back = () => goBack(router, "/decks");
  // Adding, the bar names the deck the cards go into.
  const title = adding ? name.trim() || w.dkNewDeck : undefined;
  return <CardPool adding={adding} startType={startType} startPack={startPack} onDone={back} header={<NavBar backLabel={startPack ? w.progReleaseOrder : w.plPileDeck} backTestID="pool-back" onBack={back} title={title} subtitle={adding ? (side ? w.plAddingSide : w.plAddingCards) : undefined} />} />;
}
