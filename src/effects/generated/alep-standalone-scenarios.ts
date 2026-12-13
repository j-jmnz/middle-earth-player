import type { Effect } from "../../catalog/boundary.ts";

// Written by pnpm data build from data/cards and data/scenarios (alep-standalone-scenarios). Do not edit.
// scripts/data/effects/templates.ts holds the sentence patterns; src/effects/authored/ holds the rest.
export const GENERATED_EFFECTS: readonly Effect[] = [
  {"id":"500002:constant:1","cardCode":"500002","lines":["500002:B:3"],"timing":"constant","condition":{"kind":"inPlay","code":"500009","is":true},"instructions":[{"verb":"Restrict","what":"advance"}]},
  {"id":"500006:triggered:1","cardCode":"500006","lines":["500006:A:3"],"timing":"triggered","trigger":"leftPlay","subject":"self","instructions":[{"verb":"LoseGame"}]},
  {"id":"501035:shadow:1","cardCode":"501035","lines":["501035:A:3"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"endOfAttack","target":"attacker"}]},
];
