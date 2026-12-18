// The rows of the Profile's "In play" block (play.tsx), as data. Pure.
import type { PlayFigures } from "../../../campaign/profile/play-figures";
import { scenarioName } from "../../data/campaign-data";
import { wordsNow, type Words } from "../../../ui/words";
import { countsLine, perGameWords } from "../words";

export type PlayFact = { id: string; title: string; figure?: string; line?: string | null };

/** The rows of "In play", in order. A breakdown row (by phase, by trait) has no figure of its own: its line is the split of the "Enemies destroyed" figure above it. */
export function playFacts(play: PlayFigures, w: Words = wordsNow()): PlayFact[] {
  const facts: PlayFact[] = [
    { id: "enemies", title: w.pfEnemiesDestroyed, figure: String(play.enemies) },
    ...(play.byPhase.length > 0 ? [{ id: "phase", title: w.pfEnemiesByPhase, line: countsLine(play.byPhase.map((one) => ({ name: one.phase, count: one.destroyed }))) }] : []),
    ...(play.byTrait.length > 0 ? [{ id: "trait", title: w.pfEnemiesByTrait, line: countsLine(play.byTrait.map((one) => ({ name: one.trait, count: one.destroyed })), 5) }] : []),
    { id: "attack", title: w.pfBiggestAttack, figure: String(play.biggestAttack) },
    { id: "explored", title: w.pfLocationsExplored, figure: String(play.explored) },
    ...(play.largestPush == null ? [] : [{ id: "push", title: w.pfMostCharacters, figure: String(play.largestPush), line: w.pfCommittedSucceeded }]),
    { id: "heroes", title: w.pfHeroesLost, figure: String(play.heroesDestroyed) },
    { id: "allies", title: w.pfAlliesLost, figure: String(play.alliesDestroyed) },
    ...play.deadliest.map((quest) => ({ id: `deadly-${quest.scenarioId}`, title: scenarioName(quest.scenarioId), figure: perGameWords(quest.perGame), line: w.pfHeroesLostAGame({ games: w.pfGames({ n: quest.games }) }) })),
  ];
  return facts;
}
