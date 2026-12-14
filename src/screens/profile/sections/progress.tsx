// "Campaign progress" and "Hero pairs" (docs/design-system.md, Profile): for each box played, the quests won and the ones never won; the hero pairs
// that win most often together.
import type { PairFigures } from "../../../campaign/profile/pairs";
import type { BoxProgress } from "../../../campaign/profile/progress";
import { scenarioName } from "../../data/campaign-data";
import { RateRow } from "../rows";
import { gamesLine, pairWords, progressWords, rateWords, unwonLine } from "../words";
import { Block, Columns } from "./block";

export function ProgressSection({ progress, wide }: { progress: readonly BoxProgress[]; wide: boolean }) {
  if (progress.length === 0) return null;
  return (
    <Block id="progress" title="Campaign progress">
      <Columns wide={wide}>
        {progress.map((box) => {
          const total = box.won.length + box.unwon.length;
          const figure = progressWords(box.won.length, total);
          const line = unwonLine(box.unwon.map(scenarioName));
          return <RateRow key={box.id} testID={`profile-progress-${box.id}`} title={box.name} rate={total === 0 ? null : box.won.length / total} rateWords={figure} line={line} said={`${box.name}, ${figure} quests won. ${line}`} />;
        })}
      </Columns>
    </Block>
  );
}

export function PairsSection({ pairs, nameOf, wide }: { pairs: readonly PairFigures[]; nameOf: (code: string) => string; wide: boolean }) {
  if (pairs.length === 0) return null;
  return (
    <Block id="pairs" title="Hero pairs">
      <Columns wide={wide}>
        {pairs.map((pair) => {
          const title = pairWords(nameOf(pair.heroes[0]), nameOf(pair.heroes[1]));
          return <RateRow key={pair.heroes.join("|")} testID={`profile-pair-${pair.heroes.join("-")}`} title={title} rate={pair.rate} rateWords={rateWords(pair.rate)} line={gamesLine(pair.games)} said={`${title}, ${rateWords(pair.rate) ?? "no"} won, ${gamesLine(pair.games)}`} />;
        })}
      </Columns>
    </Block>
  );
}
