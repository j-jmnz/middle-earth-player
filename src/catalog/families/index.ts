import { collect, type AsideSecret, type AsideUnused, type CatalogFamily } from "../family-manifest.ts";
import { manifest as attack } from "./attack.ts";
import { manifest as defense } from "./defense.ts";
import { manifest as encounter } from "./encounter.ts";
import { manifest as quest } from "./quest.ts";
import { manifest as play } from "./play.ts";
import { manifest as costs } from "./costs.ts";
import { manifest as deck } from "./deck.ts";
import { manifest as attachments } from "./attachments.ts";
import { manifest as sidequests } from "./sidequests.ts";
import { manifest as misc } from "./misc.ts";
import { manifest as burden } from "./burden.ts";
import { manifest as south } from "./south.ts";
import { manifest as campaign } from "./campaign.ts";
import { manifest as objectives } from "./objectives.ts";
import { manifest as prisoner } from "./prisoner.ts";
import { manifest as dungeon } from "./dungeon.ts";
import { manifest as caves } from "./caves.ts";
import { manifest as nightmare } from "./nightmare.ts";
import { manifest as moria } from "./moria.ts";
import { manifest as breaking } from "./breaking.ts";
import { manifest as dreamchaser } from "./dreamchaser.ts";
import { manifest as sea } from "./sea.ts";
import { manifest as uncharted } from "./uncharted.ts";
import { manifest as aflame } from "./aflame.ts";
import { manifest as stormcaller } from "./stormcaller.ts";
import { manifest as grapple } from "./grapple.ts";
import { manifest as island } from "./island.ts";
import { manifest as wilderland } from "./wilderland.ts";
import { manifest as pursuit } from "./pursuit.ts";
import { manifest as captives } from "./captives.ts";
import { manifest as fortress } from "./fortress.ts";
import { manifest as wizardry } from "./wizardry.ts";
import { manifest as mire } from "./mire.ts";
import { manifest as gollum } from "./gollum.ts";
import { manifest as harad } from "./harad.ts";
import { manifest as greyCompany } from "./grey-company.ts";
import { manifest as pelennor } from "./pelennor.ts";
import { manifest as cirithUngol } from "./cirith-ungol.ts";
import { manifest as blackGate } from "./black-gate.ts";
import { manifest as mountDoom } from "./mount-doom.ts";
import { manifest as angmar } from "./angmar.ts";
import { manifest as captured } from "./captured.ts";
import { manifest as escape } from "./escape.ts";
import { manifest as guardian } from "./guardian.ts";
import { manifest as longDark } from "./long-dark.ts";
import { manifest as nameless } from "./nameless.ts";
import { manifest as flame } from "./flame.ts";
import { manifest as smaug } from "./smaug.ts";
import { manifest as erech } from "./erech.ts";
import { manifest as westernLands } from "./western-lands.ts";
import { manifest as sack } from "./sack.ts";
import { manifest as investigation } from "./investigation.ts";
import { manifest as wizardsQuest } from "./wizards-quest.ts";
import { manifest as burgle } from "./burgle.ts";
import { manifest as pelargir } from "./pelargir.ts";
import { manifest as poison } from "./poison.ts";
import { manifest as riddles } from "./riddles.ts";
import { manifest as armies } from "./armies.ts";
import { manifest as haradrim } from "./haradrim.ts";
import { manifest as mordor } from "./mordor.ts";
import { manifest as ringMaker } from "./ring-maker.ts";
import { manifest as eorl } from "./eorl.ts";
import { manifest as playerObjectives } from "./player-objectives.ts";
import { manifest as shire } from "./shire.ts";
import { manifest as fellsummer } from "./fellsummer.ts";
import { manifest as alliance } from "./alliance.ts";
import { manifest as alepStandalone } from "./alep-standalone.ts";

// The mechanic families, in the order their verbs, triggers and flags join the shared enums (docs/architecture.md, Mechanic families). A new family is
// one file here and one in src/rules/families, and one line in this list and one in the rules list.
export const CATALOG_FAMILIES = [
  attack, defense, encounter, quest, play, costs, deck, attachments, sidequests, misc, burden, south, campaign, objectives, prisoner, dungeon, caves, nightmare, moria, breaking, dreamchaser, sea, uncharted, aflame, stormcaller, grapple, island, wilderland, pursuit, captives, fortress, wizardry, mire, gollum, harad, greyCompany, pelennor, cirithUngol, blackGate, mountDoom, angmar, captured, escape, guardian, longDark, nameless, flame, smaug, erech, investigation, wizardsQuest, poison, westernLands, sack, riddles, burgle, pelargir, armies, ringMaker, haradrim, mordor, eorl, playerObjectives, shire, fellsummer, alliance, alepStandalone,
] as const;

export const FAMILY_VERBS = collect(CATALOG_FAMILIES, "verbs");
/** Every family's verbs that hide a set-aside card (family-manifest.ts, AsideSecret), with the family that declares each. */
export const ASIDE_SECRETS: readonly (AsideSecret & { readonly family: string })[] = CATALOG_FAMILIES.flatMap((family: CatalogFamily) => (family.asideSecrets ?? []).map((secret) => ({ ...secret, family: family.name })));
/** Every family's verbs that park unused cards in the set-aside zone (family-manifest.ts, AsideUnused). */
export const ASIDE_UNUSED: readonly (AsideUnused & { readonly family: string })[] = CATALOG_FAMILIES.flatMap((family: CatalogFamily) => (family.asideUnused ?? []).map((unused) => ({ ...unused, family: family.name })));
export const FAMILY_TRIGGERS = collect(CATALOG_FAMILIES, "triggers");
export const FAMILY_FLAGS = collect(CATALOG_FAMILIES, "flags");
