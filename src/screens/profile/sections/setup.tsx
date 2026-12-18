// "Difficulty and decks" (docs/design-system.md, Profile): the win rate by difficulty, by mode card, and pre-built decks against the player's own.
import type { SetupFigures } from "../../../campaign/profile/setup-figures";
import { RateRow } from "../rows";
import { gamesLine, rateWords } from "../words";
import { Block, Columns } from "./block";
import { useWords } from "../../../ui/words";

export function SetupSection({ setup, wide }: { setup: SetupFigures; wide: boolean }) {
  const w = useWords();
  const rows = [
    ...setup.byDifficulty.map((one) => ({ id: `difficulty-${one.difficulty}`, title: one.difficulty, ...one })),
    ...setup.byModeCard.map((one) => ({ id: `mode-${one.modeCard}`, title: w.pfModeTitle({ card: one.modeCard }), ...one })),
    ...setup.byDeck.map((one) => ({ id: one.prebuilt ? "deck-prebuilt" : "deck-own", title: one.prebuilt ? w.pfPrebuiltDecks : w.pfOwnDecks, ...one })),
  ];
  if (rows.length === 0) return null;
  return (
    <Block id="setup" title={w.pfDifficultyAndDecks}>
      <Columns wide={wide}>
        {rows.map((row) => (
          <RateRow key={row.id} testID={`profile-setup-${row.id}`} title={row.title} rate={row.rate} rateWords={rateWords(row.rate)} line={gamesLine(row.games, w)} said={w.pfSaid({ title: row.title, rate: rateWords(row.rate), line: gamesLine(row.games, w) })} />
        ))}
      </Columns>
    </Block>
  );
}
