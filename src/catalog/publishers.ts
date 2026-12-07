// The fan-made publishers the app may carry (docs/brief.md, Data sources, Fan-made content). `pnpm data sync` copies a publisher's licence into the
// data/sources.json record of each of its sources (scripts/data/sources/origins.ts), and a card, scenario or campaign of its sets names it by id (src/catalog/origin.ts).
export type Publisher = { name: string; licence: string; statedBy: string; site: string; supportUrl: string; rulesUrl: string };

export const FAN_MADE_PUBLISHERS = {
  // User statement, 2026-11-23: A Long-extended Party gave written permission for this app, no commercial use. The Semi-official Errata & FAQ page that
  // data/printed cites is a place official rulings were read, not a content source (scripts/data/sources/rulings.ts indexes it by card); the `alep` source
  // (the `alep` source adapter in scripts/data/sources) pins the publisher's own pictures, rules sheets and errata page. `site` and `supportUrl` are the links the credits show
  // (docs/plans/fan-made-content.md, Credits and procedure docs): the publisher's home page and the page where its players may support it.
  alep: {
    name: "A Long-extended Party",
    licence: "written permission from the publisher for this app, no commercial use",
    statedBy: "user statement, 2026-11-23",
    site: "https://alongextendedparty.com",
    supportUrl: "https://alongextendedparty.com/support-us/",
    // The page that lists the publisher's rules sheets with its downloads (the `alep` source's page, data/sources.json), where the briefing's Rules sheet link goes.
    rulesUrl: "https://alongextendedparty.com/printing-guides-and-downloads/",
  },
} as const satisfies Record<string, Publisher>;

export type PublisherId = keyof typeof FAN_MADE_PUBLISHERS;

export const isPublisherId = (id: string): id is PublisherId => Object.hasOwn(FAN_MADE_PUBLISHERS, id);
