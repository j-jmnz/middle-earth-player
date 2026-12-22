// One rules family from the parts of the Fell Summer cycle (index.ts): its player cards, its shared sets and one part for each scenario, so that a scenario adds its verbs and hooks in its own folder and no list is edited twice. A part is a family
// manifest without the name. Where a hook answers, the first part that answers wins; where it bars or forces, any part does; where it changes the state, each runs in turn. A kind of hook no part has is left out, so the core does not call the family for it.
import type { RulesFamily, SettleHook } from "../../interpret/family-manifest.ts";

export type FellPart = Omit<RulesFamily, "name">;

type Fn = (...args: never[]) => unknown;

/** The hooks the parts have, of one kind, in order. */
function all<F extends Fn>(parts: readonly FellPart[], read: (part: FellPart) => F | undefined): F[] {
  return parts.flatMap((part) => {
    const hook = read(part);
    return hook ? [hook] : [];
  });
}

/** The first answer that is not null, or null. */
function first<A extends unknown[], R>(hooks: readonly ((...args: A) => R | null)[]): ((...args: A) => R | null) | undefined {
  if (hooks.length === 0) return undefined;
  return (...args) => {
    for (const hook of hooks) {
      const answer = hook(...args);
      if (answer != null) return answer;
    }
    return null;
  };
}

/** True when any part says so. */
function any<A extends unknown[]>(hooks: readonly ((...args: A) => boolean)[]): ((...args: A) => boolean) | undefined {
  return hooks.length === 0 ? undefined : (...args) => hooks.some((hook) => hook(...args));
}

/** Every part's list, joined. */
function joined<A extends unknown[]>(hooks: readonly ((...args: A) => readonly string[])[]): ((...args: A) => readonly string[]) | undefined {
  return hooks.length === 0 ? undefined : (...args) => hooks.flatMap((hook) => hook(...args));
}

/** The settle hooks of one phase, each on the state the one before returned. Always there: SETTLE_ORDER lists the family in every phase. */
function chained(hooks: readonly SettleHook[]): SettleHook {
  return (state, ctx, steps) => hooks.reduce((current, hook) => hook(current, ctx, steps), state);
}

/** The key with its value, or nothing when no part has the hook. */
function has<K extends string, V>(key: K, value: V | undefined): { [key in K]?: V } {
  return value === undefined ? {} : ({ [key]: value } as { [key in K]: V });
}

export function composeParts(name: string, parts: readonly FellPart[]): RulesFamily {
  const picks = all(parts, (part) => part.pick);
  const revealed = all(parts, (part) => part.revealed);
  const attached = all(parts, (part) => part.attached);
  const damaged = all(parts, (part) => part.combat?.damaged);
  const instead = all(parts, (part) => part.combat?.instead);
  const defense = all(parts, (part) => part.combat?.defense);
  const attack = all(parts, (part) => part.combat?.attack);
  const undefended = all(parts, (part) => part.combat?.undefended);
  const run = first(all(parts, (part) => part.run));
  const combat = {
    ...has("defense", first(defense)),
    ...has("attack", first(attack)),
    ...has("undefended", undefended.length === 0 ? undefined : (...args: Parameters<(typeof undefended)[number]>) => undefended.map((hook) => hook(...args)).find((found) => found.length > 0) ?? []),
    ...has("instead", first(instead)),
    ...has("damaged", damaged.length === 0 ? undefined : (...[before, after, ctx, steps]: Parameters<(typeof damaged)[number]>) => damaged.reduce((current, hook) => hook(before, current, ctx, steps), after)),
  };
  const travel = {
    ...has("may", any(all(parts, (part) => part.travel?.may))),
    ...has("reach", joined(all(parts, (part) => part.travel?.reach))),
    ...has("cost", first(all(parts, (part) => part.travel?.cost))),
    ...has("forced", joined(all(parts, (part) => part.travel?.forced))),
    ...has("unpayable", any(all(parts, (part) => part.travel?.unpayable))),
    ...has("second", any(all(parts, (part) => part.travel?.second))),
    ...has("divert", first(all(parts, (part) => part.travel?.divert))),
  };
  const round = {
    ...has("start", first(all(parts, (part) => part.round?.start))),
    ...has("reveals", first(all(parts, (part) => part.round?.reveals))),
  };
  return {
    name,
    verbs: parts.flatMap((part) => part.verbs),
    run: (...args) => run?.(...args) ?? null,
    wholeState: parts.flatMap((part) => part.wholeState ?? []),
    settle: {
      before: chained(all(parts, (part) => part.settle?.before)),
      after: chained(all(parts, (part) => part.settle?.after)),
      sweep: chained(all(parts, (part) => part.settle?.sweep)),
    },
    ...has("before", first(all(parts, (part) => part.before))),
    ...(Object.keys(travel).length > 0 ? { travel } : {}),
    ...(Object.keys(combat).length > 0 ? { combat } : {}),
    ...(Object.keys(round).length > 0 ? { round } : {}),
    ...has("pick", picks.length === 0 ? undefined : (...args: Parameters<(typeof picks)[number]>) => picks.every((hook) => hook(...args))),
    ...has("pool", first(all(parts, (part) => part.pool))),
    ...has("condition", first(all(parts, (part) => part.condition))),
    ...has("amount", first(all(parts, (part) => part.amount))),
    ...has("attached", attached.length === 0 ? undefined : (...[state, id, host, ctx]: Parameters<(typeof attached)[number]>) => attached.reduce((current, hook) => hook(current, id, host, ctx), state)),
    ...has("play", any(all(parts, (part) => part.play))),
    ...has("playReason", first(all(parts, (part) => part.playReason))),
    ...has("revealed", revealed.length === 0 ? undefined : (...[state, id, ctx]: Parameters<(typeof revealed)[number]>) => revealed.reduce((current, hook) => hook(current, id, ctx), state)),
    ...has("optionalEngage", any(all(parts, (part) => part.optionalEngage))),
    ...(all(parts, (part) => part.deckReset?.hold).length > 0 ? { deckReset: { ...has("hold", any(all(parts, (part) => part.deckReset?.hold))) } } : {}),
    ...has("questResult", first(all(parts, (part) => part.questResult))),
    ...has("idle", first(all(parts, (part) => part.idle))),
    ...has("idleCards", first(all(parts, (part) => part.idleCards))),
    ...has("triggerBar", first(all(parts, (part) => part.triggerBar))),
  };
}
