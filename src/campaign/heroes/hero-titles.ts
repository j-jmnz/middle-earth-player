// A campaign knows a hero by title, not by card: the players record the names of their heroes (ltp.fellowship-of-heroes, rr.fellowship-of-heroes), a trade
// is for "a hero with a different name", and another version of a hero costs no penalty (Hall of Beorn's ruling 2.90). Pure.
import type { PrintedCard } from "../../rules/core/printed.ts";
import type { CampaignLog } from "../log.ts";

/**
 * The log with each hero it names read as the version of him that starts at this table: his line, the Permanent cards recorded on him, and the notes that
 * name him. A hero who starts as logged, one with no version at the table and a fallen one keep their code. `granted` is the ☺ hero the scenario deals the first player:
 * a Permanent card on another version goes to him (mec112.campaign-mode-aragorn), but he is no logged hero, so no other line becomes his.
 */
export function relistedLog(log: CampaignLog, tables: readonly (readonly string[])[], granted: string | null, cards: ReadonlyMap<string, PrintedCard>): CampaignLog {
  const starting = tables.flat();
  const fallen = new Set(log.fallenHeroesBySeat.flat());
  const versionOf = (code: string, among: readonly string[]): string => {
    const hero = cards.get(code);
    if (hero?.type !== "hero" || fallen.has(code) || among.includes(code)) return code;
    return among.find((other) => cards.get(other)?.type === "hero" && cards.get(other)?.name === hero.name) ?? code;
  };
  const players = starting.filter((code) => code !== granted);
  const played = (code: string): string => versionOf(code, players);
  return {
    ...log,
    heroesBySeat: log.heroesBySeat.map((heroes) => [...new Set(heroes.map(played))]),
    campaignPool: log.campaignPool.map((card) => (card.attachedTo == null ? card : { ...card, attachedTo: versionOf(card.attachedTo, starting) })),
    captives: log.captives.map((captive) => ({ ...captive, hero: played(captive.hero) })),
    prisoner: log.prisoner == null ? null : played(log.prisoner),
    heroDamage: Object.fromEntries(Object.entries(log.heroDamage).map(([code, damage]) => [played(code), damage])),
    determined: log.determined.map(played),
  };
}
