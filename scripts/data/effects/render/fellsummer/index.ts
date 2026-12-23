// Every Fell Summer part's words, gathered for the renderer (../families.ts, ../amounts.ts, ../picks.ts): the shared sets' and each scenario's.
import { WORDS as brandywine } from "./brandywine.ts";
import { WORDS as bree } from "./bree.ts";
import { WORDS as fangs } from "./fangs.ts";
import { WORDS as oldforest } from "./oldforest.ts";
import { WORDS as pies } from "./pies.ts";
import { WORDS as shared } from "./shared.ts";
import { WORDS as sundown } from "./sundown.ts";
import { done, jsonOf, str, type Ctx, type Obj } from "../kit.ts";
import type { ConditionTemplates, Samples, Templates } from "../family-kit.ts";

const PARTS = [shared, pies, sundown, oldforest, bree, fangs, brandywine];

export const FELL_TEMPLATES: Templates = Object.assign({}, ...PARTS.map((part) => part.templates));
export const FELL_SAMPLES: Samples = Object.assign({}, ...PARTS.map((part) => part.samples));
export const FELL_AMOUNT_WORDS: Readonly<Record<string, string>> = Object.assign({}, ...PARTS.map((part) => part.amounts));
export const FELL_PICK_WORDS: Readonly<Record<string, string>> = Object.assign({}, ...PARTS.map((part) => part.picks));
export const FELL_STAT_NOTES: Readonly<Record<string, string>> = Object.assign({}, ...PARTS.map((part) => part.statNotes));
export const FELL_PICK_SAMPLES: readonly Obj[] = PARTS.flatMap((part) => part.pickSamples);

const BY_NAME: ConditionTemplates = Object.assign({}, ...PARTS.map((part) => part.conditions));
const samples: readonly Obj[] = PARTS.flatMap((part) => part.conditionSamples);

// The condition kind `fell`: the words of the part that owns its `is`.
// The template and its samples are there only while a part words a name (the schema has the kind from the start).
const conditions: ConditionTemplates = {
  fell: (c: Obj, ctx: Ctx) => {
    const made = BY_NAME[str(c.is)]?.(c, ctx);
    return made ? { text: done(ctx, made.text, c, ["kind", "is", ...made.read]), read: Object.keys(c) } : { text: jsonOf(ctx, "condition", c), read: Object.keys(c) };
  },
};
export const FELL_CONDITIONS: ConditionTemplates = Object.keys(BY_NAME).length > 0 ? conditions : {};
export const FELL_CONDITION_SAMPLES: Samples = samples.length > 0 ? { fell: samples } : {};
