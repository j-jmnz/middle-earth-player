// "Difficulty and decks" (docs/design-system.md, Profile): the win rate by difficulty, by mode card, and pre-built decks against the player's own.
import type { SetupFigures } from "../../../campaign/profile/setup-figures";
import { RateRow } from "../rows";
import { gamesLine, rateWords } from "../words";
import { Block, Columns } from "./block";

export function SetupSection({ setup, wide }: { setup: SetupFigures; wide: boolean }) {
  const rows = [
    ...setup.byDifficulty.map((one) => ({ id: `difficulty-${one.difficulty}`, title: one.difficulty, ...one })),
    ...setup.byModeCard.map((one) => ({ id: `mode-${one.modeCard}`, title: `${one.modeCard} mode`, ...one })),
    ...setup.byDeck.map((one) => ({ id: one.prebuilt ? "deck-prebuilt" : "deck-own", title: one.prebuilt ? "Pre-built decks" : "Your own decks", ...one })),
  ];
  if (rows.length === 0) return null;
  return (
    <Block id="setup" title="Difficulty and decks">
      <Columns wide={wide}>
        {rows.map((row) => (
          <RateRow key={row.id} testID={`profile-setup-${row.id}`} title={row.title} rate={row.rate} rateWords={rateWords(row.rate)} line={gamesLine(row.games)} said={`${row.title}, ${rateWords(row.rate) ?? "no"} won, ${gamesLine(row.games)}`} />
        ))}
      </Columns>
    </Block>
  );
}
