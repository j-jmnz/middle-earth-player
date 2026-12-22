import type { Effect } from "../../catalog/boundary.ts";

// Written by pnpm data build from data/cards and data/scenarios (fell-summer). Do not edit.
// scripts/data/effects/templates.ts holds the sentence patterns; src/effects/authored/ holds the rest.
export const GENERATED_EFFECTS: readonly Effect[] = [
  {"id":"307093:shadow:1","cardCode":"307093","lines":["307093:A:2"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"endOfAttack","target":"attacker"}]},
  {"id":"307099:triggered:1","cardCode":"307099","lines":["307099:B:2"],"timing":"triggered","trigger":"leftPlay","subject":{"type":"card","control":"any","names":["Night is in play, or if a Chicken objective"]},"instructions":[{"verb":"LoseGame"}]},
  {"id":"307100:triggered:1","cardCode":"307100","lines":["307100:B:1"],"timing":"triggered","trigger":"leftPlay","subject":{"type":"card","control":"any","names":["a Chicken objective"]},"instructions":[{"verb":"LoseGame"}]},
  {"id":"307100:constant:1","cardCode":"307100","lines":["307100:B:2"],"timing":"constant","condition":{"kind":"inPlay","code":"307064","is":true},"instructions":[{"verb":"Restrict","what":"advance"}]},
  {"id":"309065:shadow:1","cardCode":"309065","lines":["309065:A:2"],"timing":"shadow","instructions":[{"verb":"AfterAttack","instructions":[{"verb":"ReturnToStaging","target":{"kind":"self"}}]}]},
];
