// The pile the pool adds to, on a short window (the deck editor with a phone on its side), where the pool's controls are one toolbar
// (docs/design-system.md, Deck builder): a capsule saying where cards go ("Add to: Deck") with a down chevron, edged in the accent
// while In deck is on, which opens a paper sheet with Deck / Side deck and the In deck switch. A taller window shows the same two
// controls on a row of their own (pool/card-pool.tsx).
import { useState } from "react";
import { View } from "react-native";

import { PaperSheet, PrimaryButton, SecondaryButton, SettingSwitch } from "../kit/chrome";
import { Chevron } from "../kit/chrome-marks";
import { SheetModal } from "../kit/sheet-modal";
import { setDraftTarget, type DraftPile } from "../deck/draft";
import { useWords } from "../../ui/words";
import { PaperChip } from "./sheet-parts";

export function PileMenu({ target, inDeck, onInDeck }: { target: DraftPile; inDeck: boolean; onInDeck: (next: boolean) => void }) {
  const w = useWords();
  const [open, setOpen] = useState(false);
  const side = target === "side";
  const pile = side ? w.plPileSide : w.plPileDeck;
  return (
    <>
      <SecondaryButton
        testID="pool-pile-menu"
        label={w.plAddTo({ pile })}
        accessibilityLabel={w.a11yPileMenu({ pile, held: inDeck ? "yes" : "no" })}
        edged={inDeck}
        expanded={open}
        trailing={<Chevron direction="down" size={8} />}
        onPress={() => setOpen(true)}
      />
      <SheetModal visible={open} onRequestClose={() => setOpen(false)} scrimLabel={w.plClose}>
        <PaperSheet title={w.a11yAddCardsTo}>
          <View className="flex-row gap-2" accessibilityRole="radiogroup" accessibilityLabel={w.a11yAddCardsTo}>
            <PaperChip testID="pool-pile-deck" label={w.plPileDeck} selected={!side} stretch onPress={() => setDraftTarget("deck")} />
            <PaperChip testID="pool-pile-side deck" label={w.plPileSide} selected={side} stretch onPress={() => setDraftTarget("side")} />
          </View>
          <SettingSwitch surface="paper" roomy label={w.plInDeck} hint={side ? w.a11yOnlySideCards : w.a11yOnlyDeckCards} value={inDeck} onChange={onInDeck} testID="pool-in-deck" />
          <View className="mt-4">
            <PrimaryButton testID="pool-pile-done" label={w.doneButton} surface="paper" onPress={() => setOpen(false)} />
          </View>
        </PaperSheet>
      </SheetModal>
    </>
  );
}
