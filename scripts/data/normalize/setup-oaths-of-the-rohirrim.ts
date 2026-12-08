import { countOf, namedBy, setsOf, stepWith } from "./setup-names.ts";
import type { NameIndex, SetupClause } from "./setup-text.ts";

// Rules: alep.setup-<scenario id> of the nine scenarios of A Long-extended Party's Oaths of the Rohirrim (data/rules/entries.json).
// The sentences of the nine stage 1A cards of the cycle that the other readers do not read. Each pattern is quoted from a Setup line (data/printed/oaths-of-the-rohirrim.json),
// names the cards it moves, and returns null for a sentence it does not read (or whose card names find no card), so the scenario stays unbuilt and a name is never dropped silently.
export function readOathsOfTheRohirrim(sentence: string, names: NameIndex, after: readonly string[] = []): SetupClause[] | null {
  const named = namedBy(names);
  // A card name the Setup writes in the plural ("Enraged Dunlendings").
  const namedPlural = (phrase: string): string[] => (named(phrase).length > 0 ? named(phrase) : named(phrase.replace(/s$/, "")));
  let match: RegExpExecArray | null;

  // Ambush at Erelas: "Each player searches the encounter deck for a different enemy and adds it to the staging area."
  if (/^Each player searches the encounter deck for (?:1|an?|one) different enemy and adds it to the staging area$/i.test(sentence)) return [stepWith([])("eachPlayerAddsEnemy")];
  // The Battle for the Beacon: "Add Erelas Beacon and 1 Per Player Enraged Dunlendings to the staging area."
  if ((match = /^Add (.+?) and (\d+|an?|one) ?per player (.+?) to the staging area$/i.exec(sentence))) {
    const [fixed, each] = [named(match[1]), namedPlural(match[3] ?? "")];
    return fixed.length === 0 || each.length === 0 ? null : [{ kind: "stage", codes: fixed, perPlayer: null, count: 1 }, { kind: "stage", codes: each, perPlayer: countOf(match[2]), count: 0 }];
  }
  // The Battle for the Beacon: "Add the double-sided side quest to the staging area, Reclaim the Beacon side faceup."
  if ((match = /^Add the double-sided side quest to the staging area, (.+?) side faceup$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [{ kind: "stage", codes, perPlayer: null, count: 1 }];
  }
  // The Horse Lord's Ire: "Set Thruk, the Mount objectives, and the 8 enemies from the Orc-host encounter set aside, out of play."
  if ((match = /^Set (.+?), the Mount objectives, and the (\d+) enemies from the (.+?) encounter set aside,? out of play$/i.exec(sentence))) {
    // The printed count must be the set's enemies (their quantities). The Mounts are the objectives the sentence names by trait, less the ones a later sentence reveals ("The first player reveals Flinthoof and Brightmane"): those are not set aside.
    const set = (match[3] ?? "").trim();
    const enemies = names.cards.filter((card) => card.type === "enemy" && card.encounterSet === set).reduce((sum, card) => sum + card.quantity, 0);
    const revealed = after.flatMap((next) => named(/^The first player reveals (.+?) and adds them to the staging area$/i.exec(next)?.[1]));
    const mounts = names.cards.filter((card) => card.type === "objective" && card.traits.includes("Mount") && !revealed.includes(card.code)).map((card) => card.code);
    const leader = named(match[1]);
    return leader.length === 0 || revealed.length === 0 || enemies !== Number(match[2]) ? null : [{ kind: "aside", codes: [...leader, ...mounts], allCopies: false }, stepWith([])("setSetsAside", { asideSets: setsOf(set) })];
  }
  // The Horse Lord's Ire: "The first player reveals Flinthoof and Brightmane and adds them to the staging area."
  if ((match = /^The first player reveals (.+?) and adds them to the staging area$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [{ kind: "stage", codes, perPlayer: null, count: 1 }];
  }
  // The Horse Lord's Ire: "Then, each other player discards cards from the encounter deck until a location or enemy is discarded and adds it to the staging area."
  if (/^(?:Then, )?each other player discards cards from the encounter deck until a location or enemy is discarded and adds it to the staging area$/i.test(sentence)) {
    return [{ kind: "discardToStaging", types: ["enemy", "location"], amount: "playersLessOne", eachPlayer: true, shuffleFirst: false }];
  }
  // The Adventure Packs' stage 1A cards (the sentences are the source's text until the ledger prints them; each pattern also reads the printed form).
  // The Aldburg Plot: "Set each encounter side quest, each copy of Town Guard, and each copy of Dunlending Agents aside, out of play."
  if ((match = /^Set each encounter side quest, (.+?) aside,? out of play$/i.exec(sentence))) {
    const codes = [...names.cards.filter((card) => card.type === "encounter-side-quest").map((card) => card.code), ...names.allCodesOf(match[1] ?? "")];
    return codes.length === 0 ? null : [{ kind: "aside", codes, allCopies: true }];
  }
  // The Aldburg Plot: "Set each double-sided encounter card aside, out of play, Clue side facedown." The two locations the next sentence adds to the staging area are not set aside.
  if (/^Set each double-sided encounter card aside,? out of play, Clue side facedown$/i.test(sentence)) {
    const staged = after.flatMap((next) => named(/^Add (.+?) to the staging area$/i.exec(next)?.[1]));
    const codes = names.cards.filter((card) => card.back != null && card.type !== "quest" && card.encounterSet != null && !staged.includes(card.code)).map((card) => card.code);
    return codes.length === 0 ? null : [{ kind: "aside", codes, allCopies: false }];
  }
  // The Aldburg Plot: "Search the encounter deck for an enemy and add it to the staging area (2 different enemies instead if there are 3 or more players)."
  if ((match = /^Search the encounter deck for (?:1|an?|one) enemy and add it to the staging area \((\d+) different enemies instead if there are (\d+) or more players\)$/i.exec(sentence))) {
    return [stepWith([])("searchEnemyToStaging", { many: { count: Number(match[1]), from: Number(match[2]) } })];
  }
  // Fire on the Eastemnet: "Place 1 plus 3 Per Player steeds on Wild Steeds." (the source prints the icon as "3Per Player")
  if ((match = /^Place (\d+) plus (\d+) ?per player steeds on (.+)$/i.exec(sentence))) {
    const codes = named(match[3]);
    return codes.length === 0 ? null : [stepWith(codes)("placeSteeds", { count: Number(match[1]), copies: Number(match[2]) })];
  }
  // Fire on the Eastemnet: "Add Wild Steeds, Captured Steeds, and 1 copy of Eastemnet Pasture to the staging area." The source writes "Eastemnet Pastures"; the card is singular, so the plural is read as the card.
  if ((match = /^Add (.+?), and (\d+|an?|one) cop(?:y|ies) of (.+?) to the staging area$/i.exec(sentence))) {
    const [fixed, copies] = [named(match[1]), namedPlural(match[3] ?? "")];
    return fixed.length === 0 || copies.length === 0 ? null : [{ kind: "stage", codes: fixed, perPlayer: null, count: 1 }, { kind: "stage", codes: copies, perPlayer: null, count: countOf(match[2]) }];
  }
  // The Glittering Caves: "Add Helm Hammerhand to the staging area, Stalking side faceup." (a folded second side); Blood in the Isen: "Add the Fords objective to the staging area, Narrow Crossing side faceup."
  if ((match = /^Add (?:the )?(.+?) to the staging area, (.+?) side faceup$/i.exec(sentence))) {
    const codes = named(match[2]).length > 0 ? named(match[2]) : named(match[1]);
    return codes.length === 0 ? null : [{ kind: "stage", codes, perPlayer: null, count: 1 }];
  }
  // The Glittering Caves: "Set up the Caves Map and Clues (see insert)." The 12 cave cards form the Caves Map; the 12 cards of the Search for the Horn set form the Clue deck.
  if (/^Set up the Caves Map and Clues \(see insert\)$/i.test(sentence)) {
    const caves = names.cards.filter((card) => card.type === "cave").map((card) => card.code);
    return caves.length === 0 ? null : [stepWith(caves)("setUpCavesMap", { asideSets: ["Search for the Horn"] })];
  }
  // Mustering of the Rohirrim: "Shuffle the 5 cards with the Massing trait together into a Massing deck."
  if ((match = /^Shuffle the (\d+) cards with the ([A-Z][a-z]+) trait together into a \2 deck$/.exec(sentence))) {
    const codes = names.cards.filter((card) => card.traits.includes(match?.[2] ?? "") && card.encounterSet != null).map((card) => card.code);
    return codes.length !== Number(match[1]) ? null : [stepWith(codes)("buildMassingDeck", { trait: match[2] ?? "" })];
  }
  // Mustering of the Rohirrim: "Search the encounter deck for Írensaga, Orc-host Remnant, each Assassin enemy, and each Mustering side quest and set them aside, out of play."
  if ((match = /^Search the encounter deck for (.+?), each ([A-Z][a-z]+) enemy, and each ([A-Z][a-z]+) side quest and set them aside,? out of play$/i.exec(sentence))) {
    const [trait, quest] = [match[2] ?? "", match[3] ?? ""];
    const codes = [
      ...named(match[1]),
      ...names.cards.filter((card) => (card.type === "enemy" && card.traits.includes(trait)) || (card.type === "encounter-side-quest" && card.traits.includes(quest))).map((card) => card.code),
    ];
    return codes.length === 0 ? null : [{ kind: "aside", codes, allCopies: true }];
  }
  // The first player adds cards, and makes a location the active one: "The first player adds Massing at the Isen to the staging area and makes Deeping-stream the active location."
  if ((match = /^The first player adds (.+?) to the staging area(?: and makes (.+?) the active location)?$/i.exec(sentence))) {
    const staged = named(match[1]);
    const active = match[2] === undefined ? [] : named(match[2]);
    if (staged.length === 0 || (match[2] !== undefined && active.length === 0)) return null;
    return [{ kind: "stage", codes: staged, perPlayer: null, count: 1 }, ...(active.length > 0 ? [{ kind: "active" as const, codes: active }] : [])];
  }
  // Blood in the Isen: "Each other player searches the encounter deck for a different enemy and adds it to the staging area."
  if (/^Each other player searches the encounter deck for (?:1|an?|one) different enemy and adds it to the staging area$/i.test(sentence)) return [stepWith([])("eachOtherPlayerAddsEnemy")];
  return null;
}
