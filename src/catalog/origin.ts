import { z } from "zod";

import { FAN_MADE_PUBLISHERS, isPublisherId, type PublisherId } from "./publishers.ts";

// Where a card, a scenario or a campaign comes from (docs/brief.md, Data sources, Fan-made content). The field is absent on official content, so
// no official data file carries it; a fan-made one names its publisher by id (a key of FAN_MADE_PUBLISHERS) and, for a card, the version of the set.
export const originSchema = z.strictObject({
  publisher: z.string().min(1).refine(isPublisherId, { message: "a publisher id that src/catalog/publishers.ts declares" }),
  version: z.string().min(1).optional(),
});

export type Origin = { kind: "official" } | { kind: "fan-made"; id: PublisherId; publisher: string; version?: string };

type WithOrigin = { origin?: { publisher: string; version?: string | undefined } | undefined };

/** The origin of a card, a scenario or a campaign: what a screen reads to say it is fan-made, with the publisher's declared name. An id no publisher declares throws. */
export function originOf(facts: WithOrigin): Origin {
  const origin = facts.origin;
  if (origin === undefined) return { kind: "official" };
  if (!isPublisherId(origin.publisher)) throw new Error(`The publisher ${JSON.stringify(origin.publisher)} is not declared in src/catalog/publishers.ts`);
  const made = { kind: "fan-made" as const, id: origin.publisher, publisher: FAN_MADE_PUBLISHERS[origin.publisher].name };
  return origin.version === undefined ? made : { ...made, version: origin.version };
}

export const isFanMade = (facts: WithOrigin): boolean => originOf(facts).kind === "fan-made";
