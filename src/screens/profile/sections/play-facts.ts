// The rows of the Profile's "In play" block (play.tsx), as data. Pure.
import type { PlayFigures } from "../../../campaign/profile/play-figures";
import { scenarioName } from "../../data/campaign-data";
import { plural } from "../../history/words";
import { countsLine, perGameWords } from "../words";

export type PlayFact = { id: string; title: string; figure?: string; line?: string | null };

/** The rows of "In play", in order. A breakdown row (by phase, by trait) has no figure of its own: its line is the split of the "Enemies destroyed" figure above it. */
export function playFacts(play: PlayFigures): PlayFact[] {
  const facts: PlayFact[] = [
    { id: "enemies", title: "Enemies destroyed", figure: String(play.enemies) },
    ...(play.byPhase.length > 0 ? [{ id: "phase", title: "Enemies by phase", line: countsLine(play.byPhase.map((one) => ({ name: one.phase, count: one.destroyed }))) }] : []),
    ...(play.byTrait.length > 0 ? [{ id: "trait", title: "Enemies by trait", line: countsLine(play.byTrait.map((one) => ({ name: one.trait, count: one.destroyed })), 5) }] : []),
    { id: "attack", title: "Biggest attack", figure: String(play.biggestAttack) },
    { id: "explored", title: "Locations explored", figure: String(play.explored) },
    ...(play.largestPush == null ? [] : [{ id: "push", title: "Most characters on one quest", figure: String(play.largestPush), line: "Committed to a quest that succeeded" }]),
    { id: "heroes", title: "Heroes lost", figure: String(play.heroesDestroyed) },
    { id: "allies", title: "Allies lost", figure: String(play.alliesDestroyed) },
    ...play.deadliest.map((quest) => ({ id: `deadly-${quest.scenarioId}`, title: scenarioName(quest.scenarioId), figure: perGameWords(quest.perGame), line: `Heroes lost a game · ${plural(quest.games, "game")}` })),
  ];
  return facts;
}
