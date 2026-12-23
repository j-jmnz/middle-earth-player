// The fellsummer family: the rules of the Fell Summer cycle (docs/scenarios/fell-summer.md), composed from the parts of its player cards, its shared encounter sets and each scenario (compose.ts). A scenario adds its verbs and hooks in its own folder.
import { composeParts } from "./compose.ts";
import { part as brandywine } from "./brandywine/index.ts";
import { part as bree } from "./bree/index.ts";
import { part as fangs } from "./fangs/index.ts";
import { part as oldforest } from "./oldforest/index.ts";
import { part as pies } from "./pies/index.ts";
import { part as playerCards } from "./player-cards.ts";
import { part as shared } from "./shared/index.ts";
import { part as sundown } from "./sundown/index.ts";

export const manifest = composeParts("fellsummer", [playerCards, shared, pies, sundown, oldforest, bree, fangs, brandywine]);
