// Rules: alep.the-mirror-of-galadriel-wave-objectives (data/rules/entries.json); ledger lines 505022:B:1 and the B sides of 505021 to 505042. A Wave or Villain objective is dealt out of play and flips to its side B when it is revealed: a Commander enemy
// or a Title treachery. data/cards keeps the front as an objective and the back's facts in `back` (the catalog row holds only its title), so the engine reads the side B the objective flips to from this table, which a test compares with data/cards.
// The card is that type for the whole game: the objective's front matters only to its Setup, which resolves while the card lies out of play.
import type { PrintedSource } from "../../../core/printed.ts";

type Face = { readonly type: "enemy" | "treachery"; readonly name: string; readonly traits: readonly string[]; readonly threat?: number; readonly attack?: number; readonly defense?: number };

const WAVE_1 = { threat: 2, attack: 4, defense: 4 } as const;
const WAVE_2 = { attack: 6, defense: 4 } as const;
const enemy = (name: string, traits: readonly string[], stats: { threat?: number; attack: number; defense: number }): Face => ({ type: "enemy", name, traits, ...stats });
const title = (name: string, wave: string): Face => ({ type: "treachery", name, traits: [wave] });

/** The side B of each objective that flips to a card of another type, by code. */
export const MIRROR_FACES: Readonly<Record<string, Face>> = {
  "505021": title("Commander of the Forest", "Wave 1"),
  "505022": enemy("Arûk Rhaín", ["Wave 1", "Orc", "Commander"], WAVE_1),
  "505023": enemy("Torsea Stanomir", ["Wave 1", "Brigand", "Commander"], WAVE_1),
  "505024": enemy("Saltod, Orc Captain", ["Wave 1", "Orc", "Commander"], WAVE_1),
  "505025": enemy("Zaca, Hunter of Whispers", ["Wave 1", "Orc", "Commander"], WAVE_1),
  "505026": enemy("Tharu, Deer Clan Founder", ["Wave 1", "Dunland", "Commander"], WAVE_1),
  "505027": enemy("The Southron Champion", ["Wave 1", "Harad", "Commander"], WAVE_1),
  "505028": enemy("Shelob's Spawn", ["Wave 1", "Creature", "Commander"], WAVE_1),
  "505029": title("The Bird Mantle", "Wave 1"),
  "505030": enemy("Chieftain Shellûn", ["Wave 1", "Orc", "Commander"], WAVE_1),
  "505031": enemy("Salone Wolf-claw", ["Wave 1", "Wolf-cult", "Commander"], WAVE_1),
  "505032": enemy("Chief Turch", ["Wave 2", "Dunland", "Commander"], { threat: 3, ...WAVE_2 }),
  "505033": enemy("Grípswatch the Flayer", ["Wave 2", "Orc", "Commander"], { threat: 4, ...WAVE_2 }),
  "505034": enemy("Dreaded Gravelord", ["Wave 2", "Undead", "Commander"], { threat: 4, ...WAVE_2 }),
  "505035": title("Raider Commander", "Wave 2"),
  "505036": enemy("The Drowned King", ["Wave 2", "Undead", "Commander"], { threat: 4, ...WAVE_2 }),
  "505037": enemy("Demitrik Osmar", ["Wave 2", "Easterling", "Commander"], { threat: 4, ...WAVE_2 }),
  "505038": title("Steel Crown", "Wave 2"),
  "505039": title("Uruk-hai Commander", "Wave 2"),
  "505040": enemy("Anzu, Horse-blood Drinker", ["Wave 2", "Orc", "Commander"], { threat: 4, ...WAVE_2 }),
  "505041": title("Darkling Dour-wolf", "Wave 2"),
  "505042": enemy("Perp Lewis, Ardent Thug", ["Wave 2", "Brigand", "Commander"], { threat: 4, ...WAVE_2 }),
};

/** The card an objective of the table prints as: the enemy or treachery it flips to (an enemy with X hit points and engagement cost 50), or the card itself when it flips to none. */
export function mirrorFace(card: PrintedSource): PrintedSource {
  const face = card.type === "objective" ? MIRROR_FACES[card.code] : undefined;
  if (!face) return card;
  const { back: _back, ...rest } = card;
  if (face.type === "treachery") return { ...rest, type: "treachery", name: face.name, traits: [...face.traits], isUnique: true, typeName: "Treachery" };
  return {
    ...rest,
    type: "enemy",
    name: face.name,
    traits: [...face.traits],
    isUnique: true,
    typeName: "Enemy",
    threat: face.threat ?? null,
    attack: face.attack ?? null,
    defense: face.defense ?? null,
    health: null,
    engagementCost: 50,
    keywords: { ...card.keywords, statsX: true },
  };
}
