// The live signals (docs/architecture.md, Room server, Signals; docs/plans/online-multiplayer.md, 12): what a seat shows the other connections while it plays. A signal is not an intent: the room stores none, orders none
// and keeps none in the log or a digest; losing one costs nothing, since the next one says it all again. The shapes are strict and short, so the schema alone keeps a signal under `MAX_SIGNAL_BYTES`.
//
// A place names a card by where it is and which one, never by what it is: `c:<id>` a card of the table, `h` a card in a hand (no more), `h:<id>` a card in a hand of an Open hands table. The room drops the id
// of a hand card while Open hands is off (`scrubSignal`), whatever the sender put there.
//
// A spot is a place on the table that is not a card (Point at a place): a name from a closed list, never a coordinate, so a signal cannot name a point the table does not have. A seat's own places carry the seat.
import { z } from "zod";

import { CardPhraseSchema } from "./phrases.ts";

/** A card on the table, a card in a hand, or a card in a hand named by its instance (Open hands only). */
export const PlaceSchema = z.string().regex(/^(?:h|[hc]:[A-Za-z0-9_-]{1,12})$/);
export type Place = z.infer<typeof PlaceSchema>;

const Unit = z.number().min(0).max(1);

/** What a seat shows now: the card it looks at (a pointer's or a resting finger's), the card it picked, the card it has open large, and a card it drags with the point the finger or the pointer is at, in tenths of a percent of the canvas. Every field says "none" with null: the signal is the whole state, not a change. */
export const ViewSignalSchema = z.strictObject({
  k: z.literal("v"),
  l: PlaceSchema.nullable(),
  p: PlaceSchema.nullable(),
  o: PlaceSchema.nullable(),
  d: z.strictObject({ at: PlaceSchema, x: Unit, y: Unit }).nullable(),
});
export type ViewSignal = z.infer<typeof ViewSignalSchema>;

/** Point: the sender marks one card for the others to see. */
export const PointSignalSchema = z.strictObject({ k: z.literal("p"), at: PlaceSchema });
export type PointSignal = z.infer<typeof PointSignalSchema>;

/** The places a Point can name besides a card: the quest, the staging area, the active locations, a seat's engagement area, deck, discard pile and threat dial, and the encounter deck and discard pile. */
export const SPOTS = ["quest", "staging", "location", "location2", "engaged:0", "engaged:1", "deck:0", "deck:1", "discard:0", "discard:1", "threat:0", "threat:1", "encounterDeck", "encounterDiscard"] as const;
export const SpotSchema = z.enum(SPOTS);
export type Spot = z.infer<typeof SpotSchema>;

/** Point at a place of the table that is not a card. It has the Point rate of the room. */
export const SpotSignalSchema = z.strictObject({ k: z.literal("s"), on: SpotSchema });
export type SpotSignal = z.infer<typeof SpotSignalSchema>;

/** What a seat is about to do with a button it armed: pass, or any other answer. */
export const ARMED_KINDS = ["pass", "act"] as const;
export const ArmedKindSchema = z.enum(ARMED_KINDS);
export type ArmedKind = z.infer<typeof ArmedKindSchema>;

/** The armed button: the seat armed a two-tap dock button (`what`), or null when it disarmed, acted or timed out. The signal is the whole state. */
export const ArmedSignalSchema = z.strictObject({ k: z.literal("a"), what: ArmedKindSchema.nullable() });
export type ArmedSignal = z.infer<typeof ArmedSignalSchema>;

/** A fixed phrase on a card (`phrases.ts`): the card and the phrase's id, never text. It shows as Point does, with the words of the id, and has the Point rate. Only a client that asked with `phrases=1` is sent one. */
export const PhraseSignalSchema = z.strictObject({ k: z.literal("t"), at: PlaceSchema, say: CardPhraseSchema });
export type PhraseSignal = z.infer<typeof PhraseSignalSchema>;

export const SignalDataSchema = z.discriminatedUnion("k", [ViewSignalSchema, PointSignalSchema, SpotSignalSchema, ArmedSignalSchema, PhraseSignalSchema]);
export type SignalData = z.infer<typeof SignalDataSchema>;

/** The place of a card of the table. */
export const tablePlace = (id: string): Place => `c:${id}`;
/** The place of a card in a hand: its instance only when `named` (Open hands is on). */
export const handPlace = (id: string, named: boolean): Place => (named ? `h:${id}` : "h");

/** A place read: where, and the instance when it names one. */
export function readPlace(place: Place): { where: "table" | "hand"; id: string | null } {
  return { where: place.startsWith("c") ? "table" : "hand", id: place.length > 1 ? place.slice(2) : null };
}

const hidden = (place: Place): Place => (place.startsWith("h") ? "h" : place);

/** The signal as the room passes it on: a card in a hand loses its instance unless the table's Open hands is on. */
export function scrubSignal(data: SignalData, openHands: boolean): SignalData {
  if (openHands) return data;
  if (data.k === "p") return { k: "p", at: hidden(data.at) };
  if (data.k === "t") return { k: "t", at: hidden(data.at), say: data.say };
  if (data.k === "s" || data.k === "a") return data;
  return { k: "v", l: data.l === null ? null : hidden(data.l), p: data.p === null ? null : hidden(data.p), o: data.o === null ? null : hidden(data.o), d: data.d === null ? null : { ...data.d, at: hidden(data.d.at) } };
}

/** A view that shows nothing. */
export const EMPTY_VIEW: ViewSignal = { k: "v", l: null, p: null, o: null, d: null };
export const isEmptyView = (view: ViewSignal): boolean => view.l === null && view.p === null && view.o === null && view.d === null;
