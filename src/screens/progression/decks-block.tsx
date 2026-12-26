// The Decks block of the Release order screen (docs/design-system.md, Progression): the progression's decks, each opening the deck editor, then the Core Set decks its list does not hold yet and Build a new deck.
// The editor is pushed over Release order, so its Save and its Back come back here.
import { useRouter } from "expo-router";
import { View } from "react-native";

import type { Progression } from "../../campaign/progression/row";
import type { PoolReach } from "../../campaign/progression/pool";
import type { ProgressionPath } from "../../campaign/progression/schema";
import { useWords } from "../../ui/words";
import { DeckRow, heroFace } from "../art/hero-tile";
import { deckListsStore } from "../deck/deck-lists-store";
import { editSavedDeck, startNewDeck } from "../deck/draft";
import { newDeckName } from "../deck/status";
import { BodyText, Label, Section } from "../kit/chrome";
import { DeckOffers } from "./deck-offers";
import { reachWord } from "./step-words";
import { useProgressionDecks } from "./use-decks";

export function ProgressionDecksBlock({ progression, path, poolStep, through }: { progression: Progression; path: ProgressionPath; poolStep: string; through: PoolReach }) {
  const w = useWords();
  const router = useRouter();
  const { decks, offers, faces, names, add } = useProgressionDecks(progression, path, poolStep);
  return (
    <View testID="progression-decks">
      <Section title={w.tabDecks} className="mt-3" />
      <Label tone="muted" className="mb-2" testID="progression-decks-line">
        {w.progOnlyUpTo({ step: reachWord(through, w) })}
      </Label>
      {decks.length === 0 ? (
        <BodyText tone="muted" className="mb-2" testID="progression-decks-empty">
          {w.progNoDeckYet({ name: progression.name })}
        </BodyText>
      ) : null}
      {decks.map(({ deck, detail, short, status }) => (
        <DeckRow
          key={deck.id}
          testID={`progression-deck-${deck.id}`}
          name={deck.name}
          heroes={deck.heroes.map((code) => heroFace(faces, code))}
          detail={detail}
          short={short}
          status={status}
          onPress={() => {
            editSavedDeck(deck);
            router.push({ pathname: "/deck/[id]", params: { id: deck.id } });
          }}
        />
      ))}
      <DeckOffers
        offers={offers}
        faces={faces}
        testIDPrefix="progression-decks"
        onAdd={add}
        onBuild={() => {
          // The new deck goes into the progression's list.
          deckListsStore.getState().setOpen(progression.deckList);
          startNewDeck({ name: newDeckName(names, w) });
          router.push({ pathname: "/deck/[id]", params: { id: "new" } });
        }}
      />
    </View>
  );
}
