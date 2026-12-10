// The printed achievements that name a card of a later scenario (docs/plans/achievements-and-feats.md, Decisions: nothing is hidden except a line that names a late card, which shows once its scenario is
// reached). The scenario is the one whose encounter set first holds the named card. A line that names only a scenario's title is not here: the booklet prints the titles. Pure.
export const LATE_SCENARIO: Readonly<Record<string, string>> = {
  "ered-mithrin.slain-by-greed": "the-kings-quest",
  "ered-mithrin.there-is-no-escape": "the-withered-heath",
  "ered-mithrin.bad-bodyguard": "roam-across-rhovanion",
  "ered-mithrin.we-didnt-start-the-fire": "fire-in-the-night",
  "ered-mithrin.i-aint-afraid-of-no-ghost": "the-ghost-of-framsburg",
  "ered-mithrin.this-ones-for-lake-town": "mount-gundabad",
  "ered-mithrin.not-a-threat": "the-fate-of-wilderland",
  "ered-mithrin.mini-boss": "the-kings-quest",
  "ered-mithrin.death-of-the-author": "mount-gundabad",
  "dream-chaser.seek-and-destroy": "flight-of-the-stormcaller",
  "dream-chaser.its-sabotage": "flight-of-the-stormcaller",
  "dream-chaser.pop-a-wheelie": "the-thing-in-the-depths",
  "dream-chaser.im-on-a-boat-or-five": "a-storm-on-cobas-haven",
  "dream-chaser.message-in-a-bottle": "a-storm-on-cobas-haven",
};

/** Whether a line is shown: it names no late card, the player holds it already, or its scenario is reached. */
export function isShown(id: string, reached: ReadonlySet<string>, held: boolean): boolean {
  const scenario = LATE_SCENARIO[id];
  return scenario == null || held || reached.has(scenario);
}
