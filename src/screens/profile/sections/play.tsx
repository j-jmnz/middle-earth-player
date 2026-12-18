// "In play" (docs/design-system.md, Profile): what the play facts of the finished games say. It says how many games they come from when that is
// fewer than all of them.
import type { PlayFigures } from "../../../campaign/profile/play-figures";
import { FactRow } from "../rows";
import { sourceWords } from "../words";
import { Block, Columns } from "./block";
import { playFacts } from "./play-facts";
import { useWords } from "../../../ui/words";

export function PlaySection({ play, wide }: { play: PlayFigures; wide: boolean }) {
  const w = useWords();
  const facts = playFacts(play, w);
  return (
    <Block id="play" title={w.pfInPlay} note={sourceWords(play.games, play.of, w)}>
      <Columns wide={wide}>
        {facts.map((fact) => (
          <FactRow key={fact.id} testID={`profile-play-${fact.id}`} title={fact.title} figure={fact.figure} line={fact.line} said={[fact.title, fact.figure, fact.line].filter((part) => part).join(", ")} />
        ))}
      </Columns>
    </Block>
  );
}
