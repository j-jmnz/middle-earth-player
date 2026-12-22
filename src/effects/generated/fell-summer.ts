import type { Effect } from "../../catalog/boundary.ts";

// Written by pnpm data build from data/cards and data/scenarios (fell-summer). Do not edit.
// scripts/data/effects/templates.ts holds the sentence patterns; src/effects/authored/ holds the rest.
export const GENERATED_EFFECTS: readonly Effect[] = [
  {"id":"307067:constant:1","cardCode":"307067","lines":["307067:A:1"],"timing":"constant","instructions":[{"verb":"ModifyStat","stat":"noPlayerAttachments","amount":1,"until":"whileSourceInPlay"}]},
  {"id":"307068:constant:1","cardCode":"307068","lines":["307068:A:1"],"timing":"constant","instructions":[{"verb":"ModifyStat","stat":"noPlayerAttachments","amount":1,"until":"whileSourceInPlay"}]},
  {"id":"307069:constant:1","cardCode":"307069","lines":["307069:A:1"],"timing":"constant","instructions":[{"verb":"ModifyStat","stat":"noPlayerAttachments","amount":1,"until":"whileSourceInPlay"}]},
  {"id":"307070:constant:1","cardCode":"307070","lines":["307070:A:1"],"timing":"constant","instructions":[{"verb":"ModifyStat","stat":"noPlayerAttachments","amount":1,"until":"whileSourceInPlay"}]},
  {"id":"307093:shadow:1","cardCode":"307093","lines":["307093:A:3"],"timing":"shadow","instructions":[{"verb":"ModifyStat","stat":"attack","amount":1,"until":"endOfAttack","target":"attacker"}]},
  {"id":"307099:triggered:1","cardCode":"307099","lines":["307099:B:2"],"timing":"triggered","trigger":"leftPlay","subject":{"type":"card","control":"any","names":["Night is in play, or if a Chicken objective"]},"instructions":[{"verb":"LoseGame"}]},
  {"id":"307100:triggered:1","cardCode":"307100","lines":["307100:B:1"],"timing":"triggered","trigger":"leftPlay","subject":{"type":"card","control":"any","names":["a Chicken objective"]},"instructions":[{"verb":"LoseGame"}]},
  {"id":"307100:constant:1","cardCode":"307100","lines":["307100:B:2"],"timing":"constant","condition":{"kind":"inPlay","code":"307064","is":true},"instructions":[{"verb":"Restrict","what":"advance"}]},
  {"id":"308020:triggered:1","cardCode":"308020","lines":["308020:B:3"],"timing":"triggered","trigger":"leftPlay","subject":{"type":"card","control":"any","names":["Wolfsbane Jack"]},"instructions":[{"verb":"LoseGame"}]},
  {"id":"309052:triggered:1","cardCode":"309052","lines":["309052:A:3"],"timing":"triggered","trigger":"leftPlay","subject":"self","instructions":[{"verb":"LoseGame"}]},
  {"id":"309060:constant:1","cardCode":"309060","lines":["309060:B:1"],"timing":"constant","instructions":[{"verb":"ModifyStat","stat":"cannotHaveAttachments","amount":1,"until":"whileSourceInPlay"}]},
  {"id":"309065:shadow:1","cardCode":"309065","lines":["309065:A:3"],"timing":"shadow","instructions":[{"verb":"AfterAttack","instructions":[{"verb":"ReturnToStaging","target":{"kind":"self"}}]}]},
  {"id":"310086:triggered:1","cardCode":"310086","lines":["310086:A:2"],"timing":"triggered","trigger":"leftPlay","subject":"self","instructions":[{"verb":"LoseGame"}]},
  {"id":"310086:triggered:2","cardCode":"310086","lines":["310086:B:3"],"timing":"triggered","trigger":"leftPlay","subject":"self","instructions":[{"verb":"LoseGame"}]},
];
