// "Campaign progress" and "Hero pairs" (docs/design-system.md, Profile): for each box played, the quests won and the ones never won; the hero pairs
// that win most often together.
import type { PairFigures } from "../../../campaign/profile/pairs";
import type { BoxProgress } from "../../../campaign/profile/progress";
import { scenarioName } from "../../data/campaign-data";
import { RateRow } from "../rows";
import { gamesLine, pairWords, progressWords, rateWords, unwonLine } from "../words";
import { Block, Columns } from "./block";
import { useWords } from "../../../ui/words";

export function ProgressSection({ progress, wide }: { progress: readonly BoxProgress[]; wide: boolean }) {
  const w = useWords();
  if (progress.length === 0) return null;
  return (
    <Block id="progress" title={w.pfCampaignProgress}>
      <Columns wide={wide}>
        {progress.map((box) => {
          const total = box.won.length + box.unwon.length;
          const figure = progressWords(box.won.length, total, w);
          const line = unwonLine(box.unwon.map(scenarioName), undefined, w);
          return <RateRow key={box.id} testID={`profile-progress-${box.id}`} title={box.name} rate={total === 0 ? null : box.won.length / total} rateWords={figure} line={line} said={w.pfProgressSaid({ name: box.name, figure, line })} />;
        })}
      </Columns>
    </Block>
  );
}

export function PairsSection({ pairs, nameOf, wide }: { pairs: readonly PairFigures[]; nameOf: (code: string) => string; wide: boolean }) {
  const w = useWords();
  if (pairs.length === 0) return null;
  return (
    <Block id="pairs" title={w.pfHeroPairs}>
      <Columns wide={wide}>
        {pairs.map((pair) => {
          const title = pairWords(nameOf(pair.heroes[0]), nameOf(pair.heroes[1]), w);
          return <RateRow key={pair.heroes.join("|")} testID={`profile-pair-${pair.heroes.join("-")}`} title={title} rate={pair.rate} rateWords={rateWords(pair.rate)} line={gamesLine(pair.games, w)} said={w.pfSaid({ title, rate: rateWords(pair.rate), line: gamesLine(pair.games, w) })} />;
        })}
      </Columns>
    </Block>
  );
}
