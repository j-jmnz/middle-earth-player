// The fan-made publishers the app may carry (docs/brief.md, Data sources, Fan-made content). `pnpm data sync` copies a publisher's licence into the
// data/sources.json record of each of its sources (scripts/data/sources/origins.ts), and a card, scenario or campaign of its sets names it by id (src/catalog/origin.ts).
export const FAN_MADE_PUBLISHERS = {
  // User statement, 2026-11-23: A Long-extended Party gave written permission for this app, no commercial use. The Semi-official Errata & FAQ page that
  // data/printed cites is a place official rulings were read, not a content source (scripts/data/sources/rulings.ts indexes it by card); the `alep` source
  // (scripts/data/sources/alep.ts) pins the publisher's own pictures, rules sheets and errata page.
  alep: {
    name: "A Long-extended Party",
    licence: "written permission from the publisher for this app, no commercial use",
    statedBy: "user statement, 2026-11-23",
  },
} as const satisfies Record<string, { name: string; licence: string; statedBy: string }>;

export type PublisherId = keyof typeof FAN_MADE_PUBLISHERS;

export const isPublisherId = (id: string): id is PublisherId => Object.hasOwn(FAN_MADE_PUBLISHERS, id);
