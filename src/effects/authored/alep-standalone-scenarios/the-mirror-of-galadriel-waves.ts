import type { Effect } from "../../../catalog/boundary.ts";

// The Wave 1 and Wave 2 objectives of The Mirror of Galadriel (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel). Setup: the cards of the wave come from the collection (the app tracks none, so each record lists them, a code once for each copy,
// as the encounter sets of data/cards print them; the world loads every code named), shuffle into the wave deck, and the objective is set aside showing its side B. Side B is the Commander enemy or the Title treachery the objective flips to (src/rules/families/alep-standalone/mirror/faces.ts).
// Rules: alep.the-mirror-of-galadriel-modular, alep.faq-the-mirror-of-galadriel-decks, alep.faq-the-mirror-of-galadriel-decks (data/rules/entries.json).
const WHILE = { until: "whileSourceInPlay" } as const;
const hitPoints = (base: number, each: number) => ({ verb: "ModifyStat" as const, stat: "hitPoints" as const, amount: { players: true as const, times: each, plus: base }, ...WHILE, target: "self" as const });

export const WAVE_RECORDS: readonly Effect[] = [
  { id: "505021:setup:1", cardCode: "505021", lines: ["505021:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["01089","01089","01089","01091","01091","01074","01074","01075"], aside: ["01090"] }] },
  { id: "505022:setup:1", cardCode: "505022", lines: ["505022:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["03030","03031","03031","03031","03031","03031","03032","03032"] }] },
  { id: "505022:constant:1", cardCode: "505022", lines: ["505022:B:1"], timing: "constant", instructions: [hitPoints(3, 2)] },
  { id: "505023:setup:1", cardCode: "505023", lines: ["505023:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["05042","05042","05042","05043","05043","05044","05045","05045"] }] },
  { id: "505023:constant:1", cardCode: "505023", lines: ["505023:B:1"], timing: "constant", instructions: [hitPoints(3, 2)] },
  { id: "505024:setup:1", cardCode: "505024", lines: ["505024:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["05062","05062","05062","05063","05063","05063","05064","05064"] }] },
  { id: "505025:setup:1", cardCode: "505025", lines: ["505025:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["07038","07038","07038","07039","07039","07039","07040","07040"] }] },
  { id: "505025:constant:1", cardCode: "505025", lines: ["505025:B:1"], timing: "constant", instructions: [hitPoints(3, 2)] },
  { id: "505026:setup:1", cardCode: "505026", lines: ["505026:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["07046","07046","07047","07047","07048","07048","07048","07049","07049"] }] },
  { id: "505026:constant:1", cardCode: "505026", lines: ["505026:B:1"], timing: "constant", instructions: [hitPoints(3, 2)] },
  { id: "505027:setup:1", cardCode: "505027", lines: ["505027:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["16015","16015","16015","16042","16042","16042","16043","16043","16043"] }] },
  { id: "505028:setup:1", cardCode: "505028", lines: ["505028:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["18051","18051","18052","18052","18052","18053","18053","18053"] }] },
  { id: "505029:setup:1", cardCode: "505029", lines: ["505029:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["300034","300034","300034","300035","300035","300035","300036","300036"], aside: ["300033"] }] },
  { id: "505030:setup:1", cardCode: "505030", lines: ["505030:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["146058","146058","146058","146059","146059","146059","146060","146060","146060"] }] },
  { id: "505030:constant:1", cardCode: "505030", lines: ["505030:B:1"], timing: "constant", instructions: [hitPoints(3, 2)] },
  { id: "505031:setup:1", cardCode: "505031", lines: ["505031:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["307040","307040","307041","307041","307042","307042","307043","307043"] }] },
  { id: "505032:setup:1", cardCode: "505032", lines: ["505032:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["07042","07042","07042","07043","07043","07044","07044","07045","07045"] }] },
  { id: "505032:constant:1", cardCode: "505032", lines: ["505032:B:1"], timing: "constant", instructions: [hitPoints(6, 4)] },
  { id: "505033:setup:1", cardCode: "505033", lines: ["505033:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["09043","09043","09043","09044","09044","09044","09045","09045"] }] },
  { id: "505033:constant:1", cardCode: "505033", lines: ["505033:B:1"], timing: "constant", instructions: [hitPoints(6, 4)] },
  { id: "505034:setup:1", cardCode: "505034", lines: ["505034:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["09060","09060","09061","09061","09061","09061","09061","09062","09062"] }] },
  { id: "505034:constant:1", cardCode: "505034", lines: ["505034:B:1"], timing: "constant", instructions: [hitPoints(6, 4)] },
  { id: "505035:setup:1", cardCode: "505035", lines: ["505035:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["11064","11064","11064","11065","11065","11066","11066","11067","11067"], aside: ["11076"] }] },
  { id: "505036:setup:1", cardCode: "505036", lines: ["505036:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["11068","11068","11068","11069","11069","11070","11070","11071"] }] },
  { id: "505036:constant:1", cardCode: "505036", lines: ["505036:B:1"], timing: "constant", instructions: [hitPoints(6, 4)] },
  { id: "505037:setup:1", cardCode: "505037", lines: ["505037:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["21020","21020","21020","21021","21021","21021","21022","21022","21023","21023"] }] },
  { id: "505038:setup:1", cardCode: "505038", lines: ["505038:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["141069","141069","141069","141069","141070","141070","141070","141071"], aside: ["141068"] }] },
  { id: "505039:setup:1", cardCode: "505039", lines: ["505039:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["143036","143036","143036","143036","143063","143063","143063","143064","143064","143064"], aside: ["143023"] }] },
  { id: "505040:setup:1", cardCode: "505040", lines: ["505040:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["300042","300042","300042","300043","300043","300044","300044"], bottom: ["300041"] }] },
  { id: "505040:constant:1", cardCode: "505040", lines: ["505040:B:1"], timing: "constant", instructions: [hitPoints(6, 4)] },
  { id: "505041:setup:1", cardCode: "505041", lines: ["505041:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["307035","307035","307035","307036","307036","307037","307037","307038","307038"], aside: ["307039"] }] },
  { id: "505042:setup:1", cardCode: "505042", lines: ["505042:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["307044","307044","307045","307045","307046","307046","307047","307047"] }] },
];
