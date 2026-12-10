// The feat ids the server accepts in `POST /feats` (docs/architecture.md, Accounts): the ids of `FEATS` (src/campaign/feats/catalogue.ts), which this Worker may not import, so
// `scripts/accounts/feat-ids.test.ts` fails when the two lists differ. A feat of a newer app that is not here is left out of the request's answer until the Worker is deployed with it.
export const FEAT_IDS: ReadonlySet<string> = new Set([
  "the-road-goes-ever-on", "a-light-in-dark-places", "gathering-of-the-company", "lone-wanderer", "the-tale-begins", "onward", "together-we-strike",
  "swift-arrows", "shield-wall", "not-all-who-wander", "the-blade-reforged", "banner-of-leadership", "edge-of-tactics", "flame-of-spirit",
  "leaf-of-lore", "the-three-hunters", "kin-and-company", "unseen-by-the-eye", "edge-of-a-knife", "none-shall-fall", "last-one-standing",
  "swift-as-the-wind", "stand-together", "mighty-blow", "a-better-road", "back-again", "many-paths", "journeys-end", "a-cycle-complete",
  "a-hundred-victories", "a-victory-in-every-land", "the-free-peoples", "no-one-left-behind", "faithful-company", "the-saga-entire",
  "keeper-of-the-lists", "keeper-of-the-red-book", "captain-of-the-west", "into-the-dark", "alone-in-the-night", "not-one-lost", "before-the-dawn",
  "under-the-eye", "one-banner-in-the-night", "the-same-company", "a-cycle-of-nights", "through-shadow", "unbroken-by-shadow", "orc-slayer",
  "goblin-slayer", "spider-slayer", "warg-slayer", "troll-slayer", "barrow-bane", "scourge-of-the-corsairs", "ringwraith-slayer", "dragon-slayer",
  "flame-of-udun", "foe-hammer", "durins-folk", "riders-of-the-mark", "men-of-gondor", "the-firstborn", "under-leaf-and-bough", "stout-hearts",
  "rangers-of-the-north", "men-of-dale", "shepherds-of-the-trees", "the-last-alliance", "true-silver",
]);
