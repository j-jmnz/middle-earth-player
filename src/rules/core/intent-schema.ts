// Rules: docs/architecture.md (Engine). The shape of an intent that came over the network, checked before `reduce` reads it: strict objects (a
// key the type lacks is refused), bounded strings and arrays, and at most MAX_INTENT_BYTES in all. `SHAPES` holds one entry for each `PlayerIntent["type"]`, so a
// new intent type that has no shape fails the typecheck. Pure; no UI code.
import { z } from "zod";

import type { PlayerIntent } from "./intents.ts";

export const MAX_INTENT_BYTES = 4096;

const id = z.string().min(1).max(128);
const ids = z.array(id).max(64);
const amount = z.number().int().min(0).max(1000).optional();
const payment = z.strictObject({ heroId: id, amount: z.number().int().min(0).max(1000) });
const payments = z.array(payment).max(16);
const bare = <T extends PlayerIntent["type"]>(type: T) => z.strictObject({ type: z.literal(type) });
const counted = <T extends PlayerIntent["type"]>(type: T) => z.strictObject({ type: z.literal(type), amount });

const SHAPES = {
  Keep: bare("Keep"),
  Mulligan: bare("Mulligan"),
  Pass: bare("Pass"),
  Resign: bare("Resign"),
  PlayCard: z.strictObject({ type: z.literal("PlayCard"), cardId: id, payments, hostId: id.optional() }),
  Commit: z.strictObject({ type: z.literal("Commit"), cardIds: ids }),
  CommitHide: z.strictObject({ type: z.literal("CommitHide"), cardIds: ids }),
  CommitFortitude: z.strictObject({ type: z.literal("CommitFortitude"), cardIds: ids }),
  CommitEscape: z.strictObject({ type: z.literal("CommitEscape"), cardIds: ids }),
  Travel: z.strictObject({ type: z.literal("Travel"), locationId: id }),
  DeclineTravel: bare("DeclineTravel"),
  Engage: z.strictObject({ type: z.literal("Engage"), enemyId: id }),
  DeclineEngage: bare("DeclineEngage"),
  ChooseEnemy: z.strictObject({ type: z.literal("ChooseEnemy"), enemyId: id }),
  DeclareDefender: z.strictObject({ type: z.literal("DeclareDefender"), defenderId: id }),
  Undefended: z.strictObject({ type: z.literal("Undefended"), heroId: id.optional() }),
  DeclareAttackers: z.strictObject({ type: z.literal("DeclareAttackers"), enemyId: id, attackerIds: ids }),
  DeclineAttack: bare("DeclineAttack"),
  Distribute: z.strictObject({
    type: z.literal("Distribute"),
    assignments: z.array(z.strictObject({ cardId: id, amount: z.number().int().min(0).max(1000) })).max(64),
  }),
  Trigger: z.strictObject({ type: z.literal("Trigger"), cardId: id, effectId: id, payments: payments.optional() }),
  Choose: z.strictObject({ type: z.literal("Choose"), optionId: id }),
  ChooseResolution: z.strictObject({ type: z.literal("ChooseResolution"), optionId: id }),
  // The engine computes these numbers and refuses each one (rejectionReason); the shape lets one reach it so the refusal carries its reason.
  Draw: counted("Draw"),
  GainResources: counted("GainResources"),
  PayCost: counted("PayCost"),
  DealDamage: counted("DealDamage"),
  PlaceProgress: counted("PlaceProgress"),
  RaiseThreat: counted("RaiseThreat"),
} satisfies Record<PlayerIntent["type"], z.ZodType>;

type Shape = (typeof SHAPES)[PlayerIntent["type"]];

export const playerIntentSchema = z.discriminatedUnion("type", Object.values(SHAPES) as [Shape, ...Shape[]]);

// The result of a shape check: the intent, typed, or the reason it was refused.
export type ParsedIntent = { ok: true; intent: PlayerIntent } | { ok: false; reason: string };

// UTF-8 length of a string's code units, counted by hand (Hermes has no TextEncoder on every build).
function utf8Bytes(text: string): number {
  let bytes = 0;
  for (let at = 0; at < text.length; at += 1) {
    const unit = text.charCodeAt(at);
    if (unit < 0x80) bytes += 1;
    else if (unit < 0x800) bytes += 2;
    else if (unit >= 0xd800 && unit <= 0xdbff) {
      bytes += 4;
      at += 1;
    } else bytes += 3;
  }
  return bytes;
}

/** Checks an intent that came over the network (already parsed from JSON) before `reduce` sees it. */
export function parseIntent(raw: unknown): ParsedIntent {
  const parsed = playerIntentSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? ` at ${issue.path.join(".")}` : "";
    return { ok: false, reason: `Malformed intent: ${issue?.message ?? "invalid"}${where}` };
  }
  if (utf8Bytes(JSON.stringify(parsed.data)) > MAX_INTENT_BYTES) return { ok: false, reason: `Malformed intent: over ${MAX_INTENT_BYTES} bytes` };
  return { ok: true, intent: parsed.data };
}
