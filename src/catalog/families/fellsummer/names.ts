// The Fell Summer words of the shared schemas, gathered: the condition kind `fell` (effect-schema-conditions-table.ts), the amount key `fell` (effect-schema-amount.ts) and the pick filter `fell` (effect-schema-pick.ts). A new name goes in its
// scenario's file under names/, not here.
import * as shared from "./names/shared.ts";
import * as pies from "./names/pies.ts";
import * as sundown from "./names/sundown.ts";
import * as oldforest from "./names/oldforest.ts";
import * as bree from "./names/bree.ts";
import * as fangs from "./names/fangs.ts";
import * as brandywine from "./names/brandywine.ts";

export const FELL_CONDITIONS = [...shared.CONDITIONS, ...pies.CONDITIONS, ...sundown.CONDITIONS, ...oldforest.CONDITIONS, ...bree.CONDITIONS, ...fangs.CONDITIONS, ...brandywine.CONDITIONS] as const;
export const FELL_AMOUNTS = [...shared.AMOUNTS, ...pies.AMOUNTS, ...sundown.AMOUNTS, ...oldforest.AMOUNTS, ...bree.AMOUNTS, ...fangs.AMOUNTS, ...brandywine.AMOUNTS] as const;
export const FELL_PICKS = [...shared.PICKS, ...pies.PICKS, ...sundown.PICKS, ...oldforest.PICKS, ...bree.PICKS, ...fangs.PICKS, ...brandywine.PICKS] as const;
