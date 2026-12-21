import type { Effect } from "../../catalog/boundary.ts";

// Written by pnpm data build from data/cards and data/scenarios (alep-standalone-scenarios). Do not edit.
// scripts/data/effects/templates.ts holds the sentence patterns; src/effects/authored/ holds the rest.
export const GENERATED_EFFECTS: readonly Effect[] = [
  {"id":"500002:constant:1","cardCode":"500002","lines":["500002:B:3"],"timing":"constant","condition":{"kind":"inPlay","code":"500009","is":true},"instructions":[{"verb":"Restrict","what":"advance"}]},
  {"id":"500006:triggered:1","cardCode":"500006","lines":["500006:A:3"],"timing":"triggered","trigger":"leftPlay","subject":"self","instructions":[{"verb":"LoseGame"}]},
  {"id":"501035:shadow:1","cardCode":"501035","lines":["501035:A:3"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"endOfAttack","target":"attacker"}]},
  {"id":"503003:whenRevealed:2","cardCode":"503003","lines":["503003:B:1"],"timing":"whenRevealed","instructions":[{"verb":"AddSetAsideToStaging","code":"503042"}]},
  {"id":"503007:triggered:1","cardCode":"503007","lines":["503007:A:3"],"timing":"triggered","trigger":"leftPlay","subject":"self","instructions":[{"verb":"LoseGame"}]},
  {"id":"503026:whenRevealed:1","cardCode":"503026","lines":["503026:A:1"],"timing":"whenRevealed","instructions":[{"verb":"AddSetAsideToStaging","code":"503027"}]},
  {"id":"503029:shadow:1","cardCode":"503029","lines":["503029:A:4"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"endOfAttack","target":"attacker"}]},
  {"id":"503045:shadow:1","cardCode":"503045","lines":["503045:A:3"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"endOfAttack","target":"attacker"}]},
  {"id":"503061:constant:1","cardCode":"503061","lines":["503061:A:2"],"timing":"constant","instructions":[{"verb":"ModifyStat","stat":"cannotHaveAttachments","amount":1,"until":"whileSourceInPlay"}]},
  {"id":"505010:constant:1","cardCode":"505010","lines":["505010:A:1"],"timing":"constant","instructions":[{"verb":"AttachesTo","host":{"kind":"hero"},"limitPerHost":true}]},
  {"id":"505011:constant:1","cardCode":"505011","lines":["505011:A:1"],"timing":"constant","instructions":[{"verb":"AttachesTo","host":{"kind":"hero"}}]},
  {"id":"505013:constant:1","cardCode":"505013","lines":["505013:A:1"],"timing":"constant","instructions":[{"verb":"AttachesTo","host":{"kind":"hero"},"limitPerHost":true}]},
  {"id":"505015:constant:1","cardCode":"505015","lines":["505015:A:1"],"timing":"constant","instructions":[{"verb":"AttachesTo","host":{"kind":"hero"}}]},
  {"id":"505018:constant:1","cardCode":"505018","lines":["505018:A:1"],"timing":"constant","instructions":[{"verb":"AttachesTo","host":{"kind":"hero"}}]},
  {"id":"505044:triggered:1","cardCode":"505044","lines":["505044:A:4"],"timing":"triggered","trigger":"leftPlay","subject":"self","instructions":[{"verb":"LoseGame"}]},
  {"id":"506064:constant:1","cardCode":"506064","lines":["506064:A:1"],"timing":"constant","instructions":[{"verb":"AttachesTo","host":{"kind":"hero"}}]},
  {"id":"506083:shadow:1","cardCode":"506083","lines":["506083:A:2"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"endOfAttack","target":"attacker"}]},
  {"id":"506084:shadow:1","cardCode":"506084","lines":["506084:A:2"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"endOfAttack","target":"attacker"}]},
  {"id":"506085:shadow:1","cardCode":"506085","lines":["506085:A:2"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"endOfAttack","target":"attacker"}]},
  {"id":"506086:shadow:1","cardCode":"506086","lines":["506086:A:2"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"endOfAttack","target":"attacker"}]},
];
