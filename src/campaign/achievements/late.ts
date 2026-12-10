// The printed achievements that name a card of a later scenario (docs/plans/achievements-and-feats.md, Decisions: nothing is hidden except a line that names a late card, which shows once its scenario is
// reached). The scenario is the one whose encounter set first holds the named card. A line that names only a scenario's title is not here: the booklet prints the titles. Pure.
export const LATE_SCENARIO: Readonly<Record<string, string>> = {
  "emce.slain-by-greed": "the-kings-quest",
  "emce.there-is-no-escape": "the-withered-heath",
  "emce.bad-bodyguard": "roam-across-rhovanion",
  "emce.we-didnt-start-the-fire": "fire-in-the-night",
  "emce.i-aint-afraid-of-no-ghost": "the-ghost-of-framsburg",
  "emce.this-ones-for-lake-town": "mount-gundabad",
  "emce.not-a-threat": "the-fate-of-wilderland",
  "emce.mini-boss": "the-kings-quest",
  "emce.death-of-the-author": "mount-gundabad",
  "dcce.seek-and-destroy": "flight-of-the-stormcaller",
  "dcce.its-sabotage": "flight-of-the-stormcaller",
  "dcce.pop-a-wheelie": "the-thing-in-the-depths",
  "dcce.im-on-a-boat-or-five": "a-storm-on-cobas-haven",
  "dcce.message-in-a-bottle": "a-storm-on-cobas-haven",
};

/** Whether a line is shown: it names no late card, the player holds it already, or its scenario is reached. */
export function isShown(id: string, reached: ReadonlySet<string>, held: boolean): boolean {
  const scenario = LATE_SCENARIO[id];
  return scenario == null || held || reached.has(scenario);
}
