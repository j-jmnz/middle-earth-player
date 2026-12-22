// The announcements on the News screen, newest first (docs/design-system.md, News; docs/releasing.md, News in the app). A new one goes on top, its words in
// every menu language (src/ui/words/messages/<locale>/update.po), and reaches players with the next release; one that no longer helps anyone is taken out, its
// words with it. An id never changes.
import type { Announcement } from "./news.ts";

export const ANNOUNCEMENTS: readonly Announcement[] = [
  { id: "1-24-0-does-not-open", date: "2026-12-18", title: (w) => w.newsVersion124, body: (w) => w.newsVersion124Body },
  { id: "online-play-beta", date: "2026-12-16", link: "discord", title: (w) => w.newsOnlineBeta, body: (w) => w.newsOnlineBetaBody },
];
