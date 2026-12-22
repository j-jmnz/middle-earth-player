import type { ReduceContext } from "../../src/rules/engine/reduce.ts";

import * as knife from "../scenarios/a-knife-in-the-dark/game.ts";
import * as ford from "../scenarios/flight-to-the-ford/game.ts";
import * as south from "../scenarios/the-ring-goes-south/game.ts";
import * as moria from "../scenarios/journey-in-the-dark/game.ts";
import * as breaking from "../scenarios/breaking-of-the-fellowship/game.ts";
import * as mirkwood from "../scenarios/passage-through-mirkwood/game.ts";
import * as anduin from "../scenarios/journey-along-the-anduin/game.ts";
import * as dolGuldur from "../scenarios/escape-from-dol-guldur/game.ts";
import * as oath from "../scenarios/the-oath/game.ts";
import * as caves from "../scenarios/the-caves-of-nibin-dum/game.ts";
import * as voyage from "../scenarios/voyage-across-belegaer/game.ts";
import * as fate from "../scenarios/the-fate-of-numenor/game.ts";
import * as raid from "../scenarios/raid-on-the-grey-havens/game.ts";
import * as flight from "../scenarios/flight-of-the-stormcaller/game.ts";
import * as depths from "../scenarios/the-thing-in-the-depths/game.ts";
import * as temple from "../scenarios/temple-of-the-deceived/game.ts";
import * as ruins from "../scenarios/the-drowned-ruins/game.ts";
import * as haven from "../scenarios/a-storm-on-cobas-haven/game.ts";
import * as corsairs from "../scenarios/the-city-of-corsairs/game.ts";
import * as upanduin from "../scenarios/journey-up-the-anduin/game.ts";
import * as lostmirk from "../scenarios/lost-in-mirkwood/game.ts";
import * as kingsquest from "../scenarios/the-kings-quest/game.ts";
import * as heath from "../scenarios/the-withered-heath/game.ts";
import * as rhovanion from "../scenarios/roam-across-rhovanion/game.ts";
import * as night from "../scenarios/fire-in-the-night/game.ts";
import * as framsburg from "../scenarios/the-ghost-of-framsburg/game.ts";
import * as gundabad from "../scenarios/mount-gundabad/game.ts";
import * as wilderland from "../scenarios/the-fate-of-wilderland/game.ts";
import * as hai from "../scenarios/the-uruk-hai/game.ts";
import * as deep from "../scenarios/helms-deep/game.ts";
import * as isengard from "../scenarios/the-road-to-isengard/game.ts";
import * as marshes from "../scenarios/the-passage-of-the-marshes/game.ts";
import * as roads from "../scenarios/journey-to-the-cross-roads/game.ts";
import * as lair from "../scenarios/shelobs-lair/game.ts";
import * as company from "../scenarios/the-passing-of-the-grey-company/game.ts";
import * as gondor from "../scenarios/the-siege-of-gondor/game.ts";
import * as fields from "../scenarios/the-battle-of-the-pelennor-fields/game.ts";
import * as ungol from "../scenarios/the-tower-of-cirith-ungol/game.ts";
import * as opens from "../scenarios/the-black-gate-opens/game.ts";
import * as doom from "../scenarios/mount-doom/game.ts";
import * as chetwood from "../scenarios/intruders-in-chetwood/game.ts";
import * as hills from "../scenarios/the-weather-hills/game.ts";
import * as dike from "../scenarios/deadmens-dike/game.ts";
import * as eriador from "../scenarios/the-wastes-of-eriador/game.ts";
import * as gram from "../scenarios/escape-from-mount-gram/game.ts";
import * as ettenmoors from "../scenarios/across-the-ettenmoors/game.ts";
import * as rhudaur from "../scenarios/the-treachery-of-rhudaur/game.ts";
import * as dum from "../scenarios/the-battle-of-carn-dum/game.ts";
import * as realm from "../scenarios/the-dread-realm/game.ts";
import * as gollum from "../scenarios/the-hunt-for-gollum/game.ts";
import * as carrock from "../scenarios/conflict-at-the-carrock/game.ts";
import * as rhosgobel from "../scenarios/a-journey-to-rhosgobel/game.ts";
import * as muil from "../scenarios/the-hills-of-emyn-muil/game.ts";
import * as deadmarshes from "../scenarios/the-dead-marshes/game.ts";
import * as returnmirkwood from "../scenarios/return-to-mirkwood/game.ts";
import * as pit from "../scenarios/into-the-pit/game.ts";
import * as level from "../scenarios/the-seventh-level/game.ts";
import * as frommoria from "../scenarios/flight-from-moria/game.ts";
import * as gate from "../scenarios/the-redhorn-gate/game.ts";
import * as rivendell from "../scenarios/road-to-rivendell/game.ts";
import * as water from "../scenarios/the-watcher-in-the-water/game.ts";
import * as dark from "../scenarios/the-long-dark/game.ts";
import * as stone from "../scenarios/foundations-of-stone/game.ts";
import * as flame from "../scenarios/shadow-and-flame/game.ts";
import * as pelargir from "../scenarios/peril-in-pelargir/game.ts";
import * as spiders from "../scenarios/flies-and-spiders/game.ts";
import * as osgiliath from "../scenarios/the-massing-at-osgiliath/game.ts";
import * as town from "../scenarios/the-battle-of-lake-town/game.ts";
import * as erech from "../scenarios/the-stone-of-erech/game.ts";
import * as forest from "../scenarios/the-old-forest/game.ts";
import * as downs from "../scenarios/fog-on-the-barrow-downs/game.ts";
import * as belegost from "../scenarios/the-ruins-of-belegost/game.ts";
import * as pony from "../scenarios/murder-at-the-prancing-pony/game.ts";
import * as annuminas from "../scenarios/the-siege-of-annuminas/game.ts";
import * as guldur from "../scenarios/attack-on-dol-guldur/game.ts";
import * as quest from "../scenarios/the-wizards-quest/game.ts";
import * as woodland from "../scenarios/the-woodland-realm/game.ts";
import * as mines from "../scenarios/the-mines-of-moria/game.ts";
import * as khazad from "../scenarios/escape-from-khazad-dum/game.ts";
import * as dreadnaught from "../scenarios/the-hunt-for-the-dreadnaught/game.ts";
import * as armies from "../scenarios/the-battle-of-five-armies/game.ts";
import * as grim from "../scenarios/over-the-misty-mountains-grim/game.ts";
import * as day from "../scenarios/we-must-away-ere-break-of-day/game.ts";
import * as dim from "../scenarios/dungeons-deep-and-caverns-dim/game.ts";
import * as mountain from "../scenarios/the-lonely-mountain/game.ts";
import * as ithilien from "../scenarios/into-ithilien/game.ts";
import * as andros from "../scenarios/the-siege-of-cair-andros/game.ts";
import * as fear from "../scenarios/the-stewards-fear/game.ts";
import * as druadan from "../scenarios/the-druadan-forest/game.ts";
import * as din from "../scenarios/encounter-at-amon-din/game.ts";
import * as assault from "../scenarios/assault-on-osgiliath/game.ts";
import * as blood from "../scenarios/the-blood-of-gondor/game.ts";
import * as vale from "../scenarios/the-morgul-vale/game.ts";
import * as isen from "../scenarios/the-fords-of-isen/game.ts";
import * as orc from "../scenarios/to-catch-an-orc/game.ts";
import * as fangorn from "../scenarios/into-fangorn/game.ts";
import * as umbar from "../scenarios/escape-from-umbar/game.ts";
import * as crossing from "../scenarios/desert-crossing/game.ts";
import * as trap from "../scenarios/the-dunland-trap/game.ts";
import * as trials from "../scenarios/the-three-trials/game.ts";
import * as mordor from "../scenarios/the-long-arm-of-mordor/game.ts";
import * as mumakil from "../scenarios/the-mumakil/game.ts";
import * as tharbad from "../scenarios/trouble-in-tharbad/game.ts";
import * as eilph from "../scenarios/the-nin-in-eilph/game.ts";
import * as secret from "../scenarios/celebrimbors-secret/game.ts";
import * as crown from "../scenarios/the-antlered-crown/game.ts";
import * as harad from "../scenarios/race-across-harad/game.ts";
import * as sands from "../scenarios/beneath-the-sands/game.ts";
import * as serpent from "../scenarios/the-black-serpent/game.ts";
import * as poros from "../scenarios/the-crossings-of-poros/game.ts";
import * as gurat from "../scenarios/the-dungeons-of-cirith-gurat/game.ts";
import * as running from "../scenarios/the-river-running/game.ts";
import * as dorwinion from "../scenarios/danger-in-dorwinion/game.ts";
import * as templedoom from "../scenarios/the-temple-of-doom/game.ts";
import * as ruin from "../scenarios/wrath-and-ruin/game.ts";
import * as ulfast from "../scenarios/the-city-of-ulfast/game.ts";
import * as wainriders from "../scenarios/challenge-of-the-wainriders/game.ts";
import * as mountains from "../scenarios/under-the-ash-mountains/game.ts";
import * as nurn from "../scenarios/the-fortress-of-nurn/game.ts";
import * as sorrow from "../scenarios/the-land-of-sorrow/game.ts";
import * as erelas from "../scenarios/ambush-at-erelas/game.ts";
import * as beacon from "../scenarios/the-battle-for-the-beacon/game.ts";
import * as ire from "../scenarios/the-horse-lords-ire/game.ts";
import * as plot from "../scenarios/the-aldburg-plot/game.ts";
import * as eastemnet from "../scenarios/fire-on-the-eastemnet/game.ts";
import * as rohan from "../scenarios/the-gap-of-rohan/game.ts";
import * as glittering from "../scenarios/the-glittering-caves/game.ts";
import * as rohirrim from "../scenarios/mustering-of-the-rohirrim/game.ts";
import * as bloodisen from "../scenarios/blood-in-the-isen/game.ts";
import * as shire from "../scenarios/the-scouring-of-the-shire/game.ts";
import * as abroad from "../scenarios/the-nine-are-abroad/game.ts";
import * as erebor from "../scenarios/the-siege-of-erebor/game.ts";
import * as hobbit from "../scenarios/alep-the-hobbit/game.ts";
import * as galadriel from "../scenarios/the-mirror-of-galadriel/game.ts";
// import * as pursuit from "../scenarios/the-brandywine-pursuit/game.ts";
// import * as fangs from "../scenarios/fangs-in-the-dark/game.ts";
// import * as bree from "../scenarios/strange-news-in-bree/game.ts";
// import * as old from "../scenarios/secrets-of-the-old-forest/game.ts";
// import * as sundown from "../scenarios/sundown-on-the-shire/game.ts";
// import * as party from "../scenarios/pies-for-the-party/game.ts";

import type { PlayedGame } from "./game-kit.ts";

// Every scenario's golden games (the `*_GOLDENS` of its test/scenarios/<id>/game.ts), in campaign order and then the cycle's pack order. The reader check
// (src/play/reader-play/games.ts) plays them, `pnpm test scenario` filters the fixtures by an entry's title and
// `pnpm scenario new` reads the previous part's names here. Each scenario's golden.test.ts plays, pins, cause-checks and replays its
// goldens (test/harness/golden-suite.ts). A Shadow of the Past's goldens are the filler-hero games and the starter decks
// (test/scenarios/a-shadow-of-the-past/game.ts); src/campaign/causes.test.ts and replay.test.ts read them directly.
export type GoldenGame = Pick<PlayedGame, "start" | "intents" | "state" | "steps">;

export type GoldenEntry = {
  scenarioId: string;
  title: string;
  goldens: readonly { name: string; decks: string }[];
  /** The world a golden with these decks is played in. */
  world: (decks: string) => Promise<{ ctx: ReduceContext }>;
  play: (golden: { name: string; decks: string }, ctx: ReduceContext) => GoldenGame;
};

// Erases a scenario's own golden and deck types: its goldens are played in the world of their own `decks`.
function entry<G extends { name: string; decks: string }>(scenarioId: string, title: string, goldens: readonly G[], world: (decks: G["decks"]) => Promise<{ ctx: ReduceContext }>, play: (golden: G, ctx: ReduceContext) => GoldenGame): GoldenEntry {
  return { scenarioId, title, goldens, world: (decks) => world(decks as G["decks"]), play: (golden, ctx) => play(golden as G, ctx) };
}

export const GOLDEN_REGISTRY: readonly GoldenEntry[] = [
  entry("a-knife-in-the-dark", "A Knife in the Dark", knife.KNIFE_GOLDENS, knife.knifeWorld, knife.playGolden),
  entry("flight-to-the-ford", "Flight to the Ford", ford.FORD_GOLDENS, ford.fordWorld, ford.playGolden),
  entry("the-ring-goes-south", "The Ring Goes South", south.SOUTH_GOLDENS, south.southWorld, south.playGolden),
  entry("journey-in-the-dark", "Journey in the Dark", moria.MORIA_GOLDENS, moria.moriaWorld, moria.playGolden),
  entry("breaking-of-the-fellowship", "Breaking of the Fellowship", breaking.BREAKING_GOLDENS, breaking.breakingGameWorld, breaking.playGolden),
  entry("passage-through-mirkwood", "Passage Through Mirkwood", mirkwood.MIRKWOOD_GOLDENS, mirkwood.mirkwoodWorld, mirkwood.playGolden),
  entry("journey-along-the-anduin", "Journey Along the Anduin", anduin.ANDUIN_GOLDENS, anduin.anduinWorld, anduin.playGolden),
  entry("escape-from-dol-guldur", "Escape from Dol Guldur", dolGuldur.DOL_GULDUR_GOLDENS, dolGuldur.dolGuldurWorld, dolGuldur.playGolden),
  entry("the-oath", "The Oath", oath.OATH_GOLDENS, oath.oathWorld, oath.playGolden),
  entry("the-caves-of-nibin-dum", "The Caves of Nibin-Dûm", caves.CAVES_GOLDENS, caves.cavesWorld, caves.playGolden),
  entry("voyage-across-belegaer", "Voyage Across Belegaer", voyage.VOYAGE_GOLDENS, voyage.voyageWorld, voyage.playGolden),
  entry("the-fate-of-numenor", "The Fate of Númenor", fate.FATE_GOLDENS, fate.fateWorld, fate.playGolden),
  entry("raid-on-the-grey-havens", "Raid on the Grey Havens", raid.RAID_GOLDENS, raid.raidWorld, raid.playGolden),
  entry("flight-of-the-stormcaller", "Flight of the Stormcaller", flight.FLIGHT_GOLDENS, flight.flightWorld, flight.playGolden),
  entry("the-thing-in-the-depths", "The Thing in the Depths", depths.DEPTHS_GOLDENS, depths.depthsWorld, depths.playGolden),
  entry("temple-of-the-deceived", "Temple of the Deceived", temple.TEMPLE_GOLDENS, temple.templeWorld, temple.playGolden),
  entry("the-drowned-ruins", "The Drowned Ruins", ruins.RUINS_GOLDENS, ruins.ruinsWorld, ruins.playGolden),
  entry("a-storm-on-cobas-haven", "A Storm on Cobas Haven", haven.HAVEN_GOLDENS, haven.havenWorld, haven.playGolden),
  entry("the-city-of-corsairs", "The City of Corsairs", corsairs.CORSAIRS_GOLDENS, corsairs.corsairsWorld, corsairs.playGolden),
  entry("journey-up-the-anduin", "Journey Up the Anduin", upanduin.UPANDUIN_GOLDENS, upanduin.upanduinWorld, upanduin.playGolden),
  entry("lost-in-mirkwood", "Lost in Mirkwood", lostmirk.LOSTMIRK_GOLDENS, lostmirk.lostmirkWorld, lostmirk.playGolden),
  entry("the-kings-quest", "The King's Quest", kingsquest.KINGSQUEST_GOLDENS, kingsquest.kingsquestWorld, kingsquest.playGolden),
  entry("the-withered-heath", "The Withered Heath", heath.HEATH_GOLDENS, heath.heathWorld, heath.playGolden),
  entry("roam-across-rhovanion", "Roam Across Rhovanion", rhovanion.RHOVANION_GOLDENS, rhovanion.rhovanionWorld, rhovanion.playGolden),
  entry("fire-in-the-night", "Fire in the Night", night.NIGHT_GOLDENS, night.nightWorld, night.playGolden),
  entry("the-ghost-of-framsburg", "The Ghost of Framsburg", framsburg.FRAMSBURG_GOLDENS, framsburg.framsburgWorld, framsburg.playGolden),
  entry("mount-gundabad", "Mount Gundabad", gundabad.GUNDABAD_GOLDENS, gundabad.gundabadWorld, gundabad.playGolden),
  entry("the-fate-of-wilderland", "The Fate of Wilderland", wilderland.WILDERLAND_GOLDENS, wilderland.wilderlandWorld, wilderland.playGolden),
  entry("intruders-in-chetwood", "Intruders in Chetwood", chetwood.CHETWOOD_GOLDENS, chetwood.chetwoodWorld, chetwood.playGolden),
  entry("the-weather-hills", "The Weather Hills", hills.HILLS_GOLDENS, hills.hillsWorld, hills.playGolden),
  entry("deadmens-dike", "Deadmen's Dike", dike.DIKE_GOLDENS, dike.dikeWorld, dike.playGolden),
  entry("the-wastes-of-eriador", "The Wastes of Eriador", eriador.ERIADOR_GOLDENS, eriador.eriadorWorld, eriador.playGolden),
  entry("escape-from-mount-gram", "Escape from Mount Gram", gram.GRAM_GOLDENS, gram.gramWorld, gram.playGolden),
  entry("across-the-ettenmoors", "Across the Ettenmoors", ettenmoors.ETTENMOORS_GOLDENS, ettenmoors.ettenmoorsWorld, ettenmoors.playGolden),
  entry("the-treachery-of-rhudaur", "The Treachery of Rhudaur", rhudaur.RHUDAUR_GOLDENS, rhudaur.rhudaurWorld, rhudaur.playGolden),
  entry("the-battle-of-carn-dum", "The Battle of Carn Dûm", dum.DUM_GOLDENS, dum.dumWorld, dum.playGolden),
  entry("the-dread-realm", "The Dread Realm", realm.REALM_GOLDENS, realm.realmWorld, realm.playGolden),
  entry("the-uruk-hai", "The Uruk-hai", hai.HAI_GOLDENS, hai.haiWorld, hai.playGolden),
  entry("helms-deep", "Helm's Deep", deep.DEEP_GOLDENS, deep.deepWorld, deep.playGolden),
  entry("the-road-to-isengard", "The Road to Isengard", isengard.ISENGARD_GOLDENS, isengard.isengardWorld, isengard.playGolden),
  entry("the-passage-of-the-marshes", "The Passage of the Marshes", marshes.MARSHES_GOLDENS, marshes.marshesWorld, marshes.playGolden),
  entry("journey-to-the-cross-roads", "Journey to the Cross-roads", roads.ROADS_GOLDENS, roads.roadsWorld, roads.playGolden),
  entry("shelobs-lair", "Shelob's Lair", lair.LAIR_GOLDENS, lair.lairWorld, lair.playGolden),
  entry("the-passing-of-the-grey-company", "The Passing of the Grey Company", company.COMPANY_GOLDENS, company.companyWorld, company.playGolden),
  entry("the-siege-of-gondor", "The Siege of Gondor", gondor.GONDOR_GOLDENS, gondor.gondorWorld, gondor.playGolden),
  entry("the-battle-of-the-pelennor-fields", "The Battle of the Pelennor Fields", fields.FIELDS_GOLDENS, fields.fieldsWorld, fields.playGolden),
  entry("the-tower-of-cirith-ungol", "The Tower of Cirith Ungol", ungol.UNGOL_GOLDENS, ungol.ungolWorld, ungol.playGolden),
  entry("the-black-gate-opens", "The Black Gate Opens", opens.OPENS_GOLDENS, opens.opensWorld, opens.playGolden),
  entry("mount-doom", "Mount Doom", doom.DOOM_GOLDENS, doom.doomWorld, doom.playGolden),
  // Shadows of Mirkwood, a cycle (standalone games, no Campaign Mode), after the campaigns: `pnpm scenario new` adds each scenario's entry here, in pack order.
  entry("the-hunt-for-gollum", "The Hunt for Gollum", gollum.GOLLUM_GOLDENS, gollum.gollumWorld, gollum.playGolden),
  entry("conflict-at-the-carrock", "Conflict at the Carrock", carrock.CARROCK_GOLDENS, carrock.carrockWorld, carrock.playGolden),
  entry("a-journey-to-rhosgobel", "A Journey to Rhosgobel", rhosgobel.RHOSGOBEL_GOLDENS, rhosgobel.rhosgobelWorld, rhosgobel.playGolden),
  entry("the-hills-of-emyn-muil", "The Hills of Emyn Muil", muil.MUIL_GOLDENS, muil.muilWorld, muil.playGolden),
  entry("the-dead-marshes", "The Dead Marshes", deadmarshes.DEADMARSHES_GOLDENS, deadmarshes.deadmarshesWorld, deadmarshes.playGolden),
  entry("return-to-mirkwood", "Return to Mirkwood", returnmirkwood.RETURNMIRKWOOD_GOLDENS, returnmirkwood.returnmirkwoodWorld, returnmirkwood.playGolden),
  entry("into-the-pit", "Into the Pit", pit.PIT_GOLDENS, pit.pitWorld, pit.playGolden),
  entry("the-seventh-level", "The Seventh Level", level.LEVEL_GOLDENS, level.levelWorld, level.playGolden),
  entry("flight-from-moria", "Flight from Moria", frommoria.FROMMORIA_GOLDENS, frommoria.frommoriaWorld, frommoria.playGolden),
  entry("the-redhorn-gate", "The Redhorn Gate", gate.GATE_GOLDENS, gate.gateWorld, gate.playGolden),
  entry("road-to-rivendell", "Road to Rivendell", rivendell.RIVENDELL_GOLDENS, rivendell.rivendellWorld, rivendell.playGolden),
  entry("the-watcher-in-the-water", "The Watcher in the Water", water.WATER_GOLDENS, water.waterWorld, water.playGolden),
  entry("the-long-dark", "The Long Dark", dark.DARK_GOLDENS, dark.darkWorld, dark.playGolden),
  entry("foundations-of-stone", "Foundations of Stone", stone.STONE_GOLDENS, stone.stoneWorld, stone.playGolden),
  entry("shadow-and-flame", "Shadow and Flame", flame.FLAME_GOLDENS, flame.flameWorld, flame.playGolden),
  entry("we-must-away-ere-break-of-day", "We Must Away, Ere Break of Day", day.DAY_GOLDENS, day.dayWorld, day.playGolden),
  entry("over-the-misty-mountains-grim", "Over the Misty Mountains Grim", grim.GRIM_GOLDENS, grim.grimWorld, grim.playGolden),
  entry("dungeons-deep-and-caverns-dim", "Dungeons Deep and Caverns Dim", dim.DIM_GOLDENS, dim.dimWorld, dim.playGolden),
  entry("flies-and-spiders", "Flies and Spiders", spiders.SPIDERS_GOLDENS, spiders.spidersWorld, spiders.playGolden),
  entry("the-lonely-mountain", "The Lonely Mountain", mountain.MOUNTAIN_GOLDENS, mountain.mountainWorld, mountain.playGolden),
  entry("the-battle-of-five-armies", "The Battle of Five Armies", armies.ARMIES_GOLDENS, armies.armiesWorld, armies.playGolden),
  entry("peril-in-pelargir", "Peril in Pelargir", pelargir.PELARGIR_GOLDENS, pelargir.pelargirWorld, pelargir.playGolden),
  entry("into-ithilien", "Into Ithilien", ithilien.ITHILIEN_GOLDENS, ithilien.ithilienWorld, ithilien.playGolden),
  entry("the-siege-of-cair-andros", "The Siege of Cair Andros", andros.ANDROS_GOLDENS, andros.androsWorld, andros.playGolden),
  entry("the-stewards-fear", "The Steward's Fear", fear.FEAR_GOLDENS, fear.fearWorld, fear.playGolden),
  entry("the-druadan-forest", "The Drúadan Forest", druadan.DRUADAN_GOLDENS, druadan.druadanWorld, druadan.playGolden),
  entry("encounter-at-amon-din", "Encounter at Amon Dîn", din.DIN_GOLDENS, din.dinWorld, din.playGolden),
  entry("assault-on-osgiliath", "Assault on Osgiliath", assault.ASSAULT_GOLDENS, assault.assaultWorld, assault.playGolden),
  entry("the-blood-of-gondor", "The Blood of Gondor", blood.BLOOD_GOLDENS, blood.bloodWorld, blood.playGolden),
  entry("the-morgul-vale", "The Morgul Vale", vale.VALE_GOLDENS, vale.valeWorld, vale.playGolden),
  entry("the-fords-of-isen", "The Fords of Isen", isen.ISEN_GOLDENS, isen.isenWorld, isen.playGolden),
  entry("to-catch-an-orc", "To Catch an Orc", orc.ORC_GOLDENS, orc.orcWorld, orc.playGolden),
  entry("into-fangorn", "Into Fangorn", fangorn.FANGORN_GOLDENS, fangorn.fangornWorld, fangorn.playGolden),
  entry("the-dunland-trap", "The Dunland Trap", trap.TRAP_GOLDENS, trap.trapWorld, trap.playGolden),
  entry("the-three-trials", "The Three Trials", trials.TRIALS_GOLDENS, trials.trialsWorld, trials.playGolden),
  entry("trouble-in-tharbad", "Trouble in Tharbad", tharbad.THARBAD_GOLDENS, tharbad.tharbadWorld, tharbad.playGolden),
  entry("the-nin-in-eilph", "The Nîn-in-Eilph", eilph.EILPH_GOLDENS, eilph.eilphWorld, eilph.playGolden),
  entry("celebrimbors-secret", "Celebrimbor's Secret", secret.SECRET_GOLDENS, secret.secretWorld, secret.playGolden),
  entry("the-antlered-crown", "The Antlered Crown", crown.CROWN_GOLDENS, crown.crownWorld, crown.playGolden),
  entry("escape-from-umbar", "Escape from Umbar", umbar.UMBAR_GOLDENS, umbar.umbarWorld, umbar.playGolden),
  entry("desert-crossing", "Desert Crossing", crossing.CROSSING_GOLDENS, crossing.crossingWorld, crossing.playGolden),
  entry("the-long-arm-of-mordor", "The Long Arm of Mordor", mordor.MORDOR_GOLDENS, mordor.mordorWorld, mordor.playGolden),
  entry("the-mumakil", "The Mûmakil", mumakil.MUMAKIL_GOLDENS, mumakil.mumakilWorld, mumakil.playGolden),
  entry("race-across-harad", "Race Across Harad", harad.HARAD_GOLDENS, harad.haradWorld, harad.playGolden),
  entry("beneath-the-sands", "Beneath the Sands", sands.SANDS_GOLDENS, sands.sandsWorld, sands.playGolden),
  entry("the-black-serpent", "The Black Serpent", serpent.SERPENT_GOLDENS, serpent.serpentWorld, serpent.playGolden),
  entry("the-dungeons-of-cirith-gurat", "The Dungeons of Cirith Gurat", gurat.GURAT_GOLDENS, gurat.guratWorld, gurat.playGolden),
  entry("the-crossings-of-poros", "The Crossings of Poros", poros.POROS_GOLDENS, poros.porosWorld, poros.playGolden),
  entry("the-river-running", "The River Running", running.RUNNING_GOLDENS, running.runningWorld, running.playGolden),
  entry("danger-in-dorwinion", "Danger in Dorwinion", dorwinion.DORWINION_GOLDENS, dorwinion.dorwinionWorld, dorwinion.playGolden),
  entry("the-temple-of-doom", "The Temple of Doom", templedoom.TEMPLEDOOM_GOLDENS, templedoom.templedoomWorld, templedoom.playGolden),
  entry("wrath-and-ruin", "Wrath and Ruin", ruin.RUIN_GOLDENS, ruin.ruinWorld, ruin.playGolden),
  entry("the-city-of-ulfast", "The City of Ulfast", ulfast.ULFAST_GOLDENS, ulfast.ulfastWorld, ulfast.playGolden),
  entry("challenge-of-the-wainriders", "Challenge of the Wainriders", wainriders.WAINRIDERS_GOLDENS, wainriders.wainridersWorld, wainriders.playGolden),
  entry("under-the-ash-mountains", "Under the Ash Mountains", mountains.MOUNTAINS_GOLDENS, mountains.mountainsWorld, mountains.playGolden),
  entry("the-land-of-sorrow", "The Land of Sorrow", sorrow.SORROW_GOLDENS, sorrow.sorrowWorld, sorrow.playGolden),
  entry("the-fortress-of-nurn", "The Fortress of Nurn", nurn.NURN_GOLDENS, nurn.nurnWorld, nurn.playGolden),
  entry("ambush-at-erelas", "Ambush at Erelas", erelas.ERELAS_GOLDENS, erelas.erelasWorld, erelas.playGolden),
  entry("the-battle-for-the-beacon", "The Battle for the Beacon", beacon.BEACON_GOLDENS, beacon.beaconWorld, beacon.playGolden),
  entry("the-horse-lords-ire", "The Horse Lord's Ire", ire.IRE_GOLDENS, ire.ireWorld, ire.playGolden),
  entry("the-aldburg-plot", "The Aldburg Plot", plot.PLOT_GOLDENS, plot.plotWorld, plot.playGolden),
  entry("fire-on-the-eastemnet", "Fire on the Eastemnet", eastemnet.EASTEMNET_GOLDENS, eastemnet.eastemnetWorld, eastemnet.playGolden),
  entry("the-gap-of-rohan", "The Gap of Rohan", rohan.ROHAN_GOLDENS, rohan.rohanWorld, rohan.playGolden),
  entry("the-glittering-caves", "The Glittering Caves", glittering.GLITTERING_GOLDENS, glittering.glitteringWorld, glittering.playGolden),
  entry("mustering-of-the-rohirrim", "Mustering of the Rohirrim", rohirrim.ROHIRRIM_GOLDENS, rohirrim.rohirrimWorld, rohirrim.playGolden),
  entry("blood-in-the-isen", "Blood in the Isen", bloodisen.BLOODISEN_GOLDENS, bloodisen.bloodisenWorld, bloodisen.playGolden),
  entry("the-scouring-of-the-shire", "The Scouring of the Shire", shire.SHIRE_GOLDENS, shire.shireWorld, shire.playGolden),
  entry("the-nine-are-abroad", "The Nine are Abroad", abroad.ABROAD_GOLDENS, abroad.abroadWorld, abroad.playGolden),
  entry("the-siege-of-erebor", "The Siege of Erebor", erebor.EREBOR_GOLDENS, erebor.ereborWorld, erebor.playGolden),
  entry("alep-the-hobbit", "The Hobbit", hobbit.HOBBIT_GOLDENS, hobbit.hobbitWorld, hobbit.playGolden),
  entry("the-mirror-of-galadriel", "The Mirror of Galadriel", galadriel.GALADRIEL_GOLDENS, galadriel.galadrielWorld, galadriel.playGolden),
  entry("the-massing-at-osgiliath", "The Massing at Osgiliath", osgiliath.OSGILIATH_GOLDENS, osgiliath.osgiliathWorld, osgiliath.playGolden),
  entry("the-battle-of-lake-town", "The Battle of Lake-town", town.TOWN_GOLDENS, town.townWorld, town.playGolden),
  entry("the-stone-of-erech", "The Stone of Erech", erech.ERECH_GOLDENS, erech.erechWorld, erech.playGolden),
  entry("the-old-forest", "The Old Forest", forest.FOREST_GOLDENS, forest.forestWorld, forest.playGolden),
  entry("fog-on-the-barrow-downs", "Fog on the Barrow-downs", downs.DOWNS_GOLDENS, downs.downsWorld, downs.playGolden),
  entry("the-ruins-of-belegost", "The Ruins of Belegost", belegost.BELEGOST_GOLDENS, belegost.belegostWorld, belegost.playGolden),
  entry("murder-at-the-prancing-pony", "Murder at the Prancing Pony", pony.PONY_GOLDENS, pony.ponyWorld, pony.playGolden),
  entry("the-siege-of-annuminas", "The Siege of Annúminas", annuminas.ANNUMINAS_GOLDENS, annuminas.annuminasWorld, annuminas.playGolden),
  entry("attack-on-dol-guldur", "Attack on Dol Guldur", guldur.GULDUR_GOLDENS, guldur.guldurWorld, guldur.playGolden),
  entry("the-wizards-quest", "The Wizard's Quest", quest.QUEST_GOLDENS, quest.questWorld, quest.playGolden),
  entry("the-woodland-realm", "The Woodland Realm", woodland.WOODLAND_GOLDENS, woodland.woodlandWorld, woodland.playGolden),
  entry("the-mines-of-moria", "The Mines of Moria", mines.MINES_GOLDENS, mines.minesWorld, mines.playGolden),
  entry("escape-from-khazad-dum", "Escape from Khazad-dûm", khazad.KHAZAD_GOLDENS, khazad.khazadWorld, khazad.playGolden),
  entry("the-hunt-for-the-dreadnaught", "The Hunt for the Dreadnaught", dreadnaught.DREADNAUGHT_GOLDENS, dreadnaught.dreadnaughtWorld, dreadnaught.playGolden),
  // entry("pies-for-the-party", "Pies for the Party", party.PARTY_GOLDENS, party.partyWorld, party.playGolden),
  // entry("sundown-on-the-shire", "Sundown on the Shire", sundown.SUNDOWN_GOLDENS, sundown.sundownWorld, sundown.playGolden),
  // entry("secrets-of-the-old-forest", "Secrets of the Old Forest", old.OLD_GOLDENS, old.oldWorld, old.playGolden),
  // entry("strange-news-in-bree", "Strange News in Bree", bree.BREE_GOLDENS, bree.breeWorld, bree.playGolden),
  // entry("fangs-in-the-dark", "Fangs in the Dark", fangs.FANGS_GOLDENS, fangs.fangsWorld, fangs.playGolden),
  // entry("the-brandywine-pursuit", "The Brandywine Pursuit", pursuit.PURSUIT_GOLDENS, pursuit.pursuitWorld, pursuit.playGolden),
];
