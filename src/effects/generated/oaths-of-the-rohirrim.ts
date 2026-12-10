import type { Effect } from "../../catalog/boundary.ts";

// Written by pnpm data build from data/cards and data/scenarios (oaths-of-the-rohirrim). Do not edit.
// scripts/data/effects/templates.ts holds the sentence patterns; src/effects/authored/ holds the rest.
export const GENERATED_EFFECTS: readonly Effect[] = [
  {"id":"300039:shadow:1","cardCode":"300039","lines":["300039:A:2"],"timing":"shadow","instructions":[{"verb":"AfterAttack","instructions":[{"verb":"ReturnToStaging","target":{"kind":"self"}}]}]},
  {"id":"300052:shadow:1","cardCode":"300052","lines":["300052:A:3"],"timing":"shadow","instructions":[{"verb":"AfterAttack","instructions":[{"verb":"ImmediateAttack","when":{"kind":"x","min":1}}]}]},
  {"id":"300072:constant:1","cardCode":"300072","lines":["300072:A:3"],"timing":"constant","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"whileSourceInPlay","target":"host"}]},
  {"id":"300073:constant:1","cardCode":"300073","lines":["300073:A:3"],"timing":"constant","instructions":[{"verb":"ModifyStat","stat":"willpower","amount":1,"until":"whileSourceInPlay","target":"host"}]},
  {"id":"301022:whenRevealed:1","cardCode":"301022","lines":["301022:B:1"],"timing":"whenRevealed","instructions":[{"verb":"AddSetAsideToStaging","code":"301014"}]},
  {"id":"301023:whenRevealed:1","cardCode":"301023","lines":["301023:B:1"],"timing":"whenRevealed","instructions":[{"verb":"AddSetAsideToStaging","code":"301017"}]},
  {"id":"305155:constant:1","cardCode":"305155","lines":["305155:A:1"],"timing":"constant","instructions":[{"verb":"ModifyStat","stat":"cannotHaveAttachments","amount":1,"until":"whileSourceInPlay"}]},
  {"id":"305174:shadow:1","cardCode":"305174","lines":["305174:A:3"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":2,"until":"endOfAttack","target":"attacker"}]},
];
