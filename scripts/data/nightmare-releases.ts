// The release steps of the Nightmare decks (docs/brief.md, Progression). No source of data/ dates a Nightmare deck (RingsDB lists no Nightmare pack), so the rows are kept here by hand: one for each group of
// three decks Fantasy Flight announced as on sale, with the date of that announcement (not the earlier Game Night Kits of some decks). `source` is the page the date rests on; `searchOnly` marks a row whose page
// was not opened: the date rests on a search result that links it, and a comment above a row says what that result lacks. No page of any row has been read. `scenarios` are the three built quests of the decks, in printed order.
export type NightmareRelease = {
  /** The id of the step ("nightmare-core-set"). */
  id: string;
  name: string;
  released: string;
  source: string;
  searchOnly?: true;
  scenarios: readonly [string, string, string];
};

export const NIGHTMARE_RELEASES: readonly NightmareRelease[] = [
  { id: "nightmare-core-set", name: "Core Set Nightmare Decks", released: "2013-08-01", source: "https://www.fantasyflightgames.com/edge_news.asp?eidn=4281", searchOnly: true, scenarios: ["passage-through-mirkwood", "journey-along-the-anduin", "escape-from-dol-guldur"] },
  // The result shows the month, not the day.
  { id: "nightmare-shadows-of-mirkwood-1", name: "Shadows of Mirkwood Nightmare Decks 1 to 3", released: "2013-12-30", source: "https://boardgamegeek.com/geeklist/181655/ffg-news-compilation-lord-rings-card-game", searchOnly: true, scenarios: ["the-hunt-for-gollum", "conflict-at-the-carrock", "a-journey-to-rhosgobel"] },
  { id: "nightmare-shadows-of-mirkwood-2", name: "Shadows of Mirkwood Nightmare Decks 4 to 6", released: "2014-04-16", source: "https://www.fantasyflightgames.com/en/news/2014/4/16/new-evils-in-the-shadows-of-mirkwood/", searchOnly: true, scenarios: ["the-hills-of-emyn-muil", "the-dead-marshes", "return-to-mirkwood"] },
  { id: "nightmare-khazad-dum", name: "Khazad-dûm Nightmare Decks", released: "2014-06-02", source: "https://gamewire.belloflostsouls.net/?p=17599", searchOnly: true, scenarios: ["into-the-pit", "the-seventh-level", "flight-from-moria"] },
  // The result shows the month, not the day.
  { id: "nightmare-over-hill-and-under-hill", name: "The Hobbit: Over Hill and Under Hill Nightmare Decks", released: "2014-07-22", source: "https://gamewire.belloflostsouls.net/?p=21330", searchOnly: true, scenarios: ["we-must-away-ere-break-of-day", "over-the-misty-mountains-grim", "dungeons-deep-and-caverns-dim"] },
  // The result names the decks and shows no date.
  { id: "nightmare-dwarrowdelf-1", name: "Dwarrowdelf Nightmare Decks 1 to 3", released: "2014-08-27", source: "https://gamewire.belloflostsouls.net/?p=24183", searchOnly: true, scenarios: ["the-redhorn-gate", "road-to-rivendell", "the-watcher-in-the-water"] },
  // The result names the decks and shows no date.
  { id: "nightmare-dwarrowdelf-2", name: "Dwarrowdelf Nightmare Decks 4 to 6", released: "2014-09-18", source: "https://www.fantasyflightgames.com/en/ffg_blog/22041/original_content", searchOnly: true, scenarios: ["the-long-dark", "foundations-of-stone", "shadow-and-flame"] },
  // The result names the decks and shows no date.
  { id: "nightmare-heirs-of-numenor", name: "Heirs of Númenor Nightmare Decks", released: "2014-10-31", source: "https://gamewire.belloflostsouls.net/?p=29095", searchOnly: true, scenarios: ["peril-in-pelargir", "into-ithilien", "the-siege-of-cair-andros"] },
  { id: "nightmare-on-the-doorstep", name: "The Hobbit: On the Doorstep Nightmare Decks", released: "2014-12-18", source: "https://gamewire.belloflostsouls.net/?p=32260", searchOnly: true, scenarios: ["flies-and-spiders", "the-lonely-mountain", "the-battle-of-five-armies"] },
  { id: "nightmare-against-the-shadow-1", name: "Against the Shadow Nightmare Decks 1 to 3", released: "2015-02-12", source: "https://www.fantasyflightgames.com/en/news/2015/2/12/back-into-the-shadows/", searchOnly: true, scenarios: ["the-stewards-fear", "the-druadan-forest", "encounter-at-amon-din"] },
  { id: "nightmare-against-the-shadow-2", name: "Against the Shadow Nightmare Decks 4 to 6", released: "2015-03-19", source: "https://www.fantasyflightgames.com/en/news/2015/3/19/deep-in-the-shadows-of-mordor/", searchOnly: true, scenarios: ["assault-on-osgiliath", "the-blood-of-gondor", "the-morgul-vale"] },
  { id: "nightmare-the-black-riders", name: "The Black Riders Nightmare Decks", released: "2015-04-10", source: "https://www.fantasyflightgames.com/en/news/2015/4/10/to-mordor-we-will-take-you/", searchOnly: true, scenarios: ["a-shadow-of-the-past", "a-knife-in-the-dark", "flight-to-the-ford"] },
  { id: "nightmare-the-voice-of-isengard", name: "The Voice of Isengard Nightmare Decks", released: "2015-07-17", source: "https://www.fantasyflightgames.com/en/news/2015/7/17/no-place-to-hide/", searchOnly: true, scenarios: ["the-fords-of-isen", "to-catch-an-orc", "into-fangorn"] },
  { id: "nightmare-the-ring-maker-1", name: "The Ring-maker Nightmare Decks 1 to 3", released: "2015-10-29", source: "https://www.fantasyflightgames.com/en/news/2015/10/29/darker-times-in-dunland/", searchOnly: true, scenarios: ["the-dunland-trap", "the-three-trials", "trouble-in-tharbad"] },
  { id: "nightmare-the-ring-maker-2", name: "The Ring-maker Nightmare Decks 4 to 6", released: "2016-03-03", source: "https://www.fantasyflightgames.com/en/news/2016/3/3/darker-roads-darker-deeds/", searchOnly: true, scenarios: ["the-nin-in-eilph", "celebrimbors-secret", "the-antlered-crown"] },
  { id: "nightmare-the-road-darkens", name: "The Road Darkens Nightmare Decks", released: "2016-03-03", source: "https://www.fantasyflightgames.com/en/news/2016/3/3/darker-roads-darker-deeds/", searchOnly: true, scenarios: ["the-ring-goes-south", "journey-in-the-dark", "breaking-of-the-fellowship"] },
  // Other results give 8 June and 2 June.
  { id: "nightmare-the-lost-realm", name: "The Lost Realm Nightmare Decks", released: "2016-06-09", source: "https://www.fantasyflightgames.com/en/news/2016/6/9/the-darkness-in-angmar/", searchOnly: true, scenarios: ["intruders-in-chetwood", "the-weather-hills", "deadmens-dike"] },
  { id: "nightmare-the-treason-of-saruman", name: "The Treason of Saruman Nightmare Decks", released: "2016-07-07", source: "https://www.fantasyflightgames.com/en/news/2016/7/7/the-darkest-betrayal/", searchOnly: true, scenarios: ["the-uruk-hai", "helms-deep", "the-road-to-isengard"] },
  { id: "nightmare-angmar-awakened-1", name: "Angmar Awakened Nightmare Decks 1 to 3", released: "2016-08-12", source: "https://www.fantasyflightgames.com/en/news/2016/8/12/travel-the-darkest-lands-of-the-north/", searchOnly: true, scenarios: ["the-wastes-of-eriador", "escape-from-mount-gram", "across-the-ettenmoors"] },
  { id: "nightmare-angmar-awakened-2", name: "Angmar Awakened Nightmare Decks 4 to 6", released: "2017-01-12", source: "https://www.fantasyflightgames.com/en/news/2017/1/12/the-dead-wont-stay-down/", searchOnly: true, scenarios: ["the-treachery-of-rhudaur", "the-battle-of-carn-dum", "the-dread-realm"] },
  { id: "nightmare-the-land-of-shadow", name: "The Land of Shadow Nightmare Decks", released: "2017-04-27", source: "https://www.fantasyflightgames.com/en/news/2017/4/27/dark-lands-made-darker/", searchOnly: true, scenarios: ["the-passage-of-the-marshes", "journey-to-the-cross-roads", "shelobs-lair"] },
  { id: "nightmare-the-grey-havens", name: "The Grey Havens Nightmare Decks", released: "2017-06-22", source: "https://www.fantasyflightgames.com/en/news/2017/6/22/the-storm-rises/", searchOnly: true, scenarios: ["voyage-across-belegaer", "the-fate-of-numenor", "raid-on-the-grey-havens"] },
  { id: "nightmare-dream-chaser-1", name: "Dream-chaser Nightmare Decks 1 to 3", released: "2017-09-14", source: "https://www.fantasyflightgames.com/en/news/2017/9/14/new-nightmares-in-middle-earth/", searchOnly: true, scenarios: ["flight-of-the-stormcaller", "the-thing-in-the-depths", "temple-of-the-deceived"] },
  { id: "nightmare-dream-chaser-2", name: "Dream-chaser Nightmare Decks 4 to 6", released: "2018-05-03", source: "https://www.fantasyflightgames.com/en/news/2018/5/3/terrors-from-the-deep/", searchOnly: true, scenarios: ["the-drowned-ruins", "a-storm-on-cobas-haven", "the-city-of-corsairs"] },
];
