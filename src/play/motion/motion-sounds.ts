// The sounds of one state's card motions and token pops (docs/design-system-table.md, Sound): each at the moment its motion shows it,
// in unscaled ms on the clock that draws it, as the landing haptic is. One sound of a kind a state, at its first moment: six cards
// drawn together make one draw sound, not six.
import type { SoundSlot } from "../../ui/sound/slots.ts";
import type { CardSlot } from "../layout/layout.ts";
import { still, type Ghost, type Motion } from "./motion.ts";
import { landTime, turnOnly } from "./pose.ts";
import type { Fx } from "./token-fx.ts";

export type SoundCue = { at: number; slot: SoundSlot };

// What a card's motion sounds like, and when, or null for a card that moves without one (a row that shifts, a card that glides to a
// new place). `fresh`: the slot was not on the table before.
function cueOf(slot: CardSlot | undefined, motion: Motion, fresh: boolean): SoundCue | null {
  if (!slot || still(motion)) return null;
  // Played from the hand: lands with a squash after its lift and glide.
  if (motion.land === "squash") return { at: landTime(motion), slot: "card.land" };
  // Dealt to an enemy facedown; a shadow card that only moves with its enemy's row makes none.
  if (slot.kind === "shadow") return fresh ? { at: motion.delay, slot: "dread.shadow" } : null;
  // Drawn: rises on an arc into the hand.
  if (slot.zone === "hand" && motion.arc > 0) return { at: motion.delay, slot: "card.draw" };
  // Revealed or turned face up: flips and lands with a pop.
  if (motion.flip && motion.land === "pop") return { at: motion.delay, slot: "card.flip" };
  // Exhausted or readied in place: the quarter turn. A character made unconscious turns away like an exhausted one, and one readied turns back (hob.unconscious-characters).
  if (turnOnly(motion)) return { at: motion.delay, slot: slot.exhausted || slot.unconscious === true || slot.faded === true ? "card.exhaust" : "card.ready" };
  return null;
}

function firstOfEach(cues: readonly SoundCue[]): SoundCue[] {
  const first = new Map<SoundSlot, SoundCue>();
  for (const cue of cues) {
    const seen = first.get(cue.slot);
    if (!seen || cue.at < seen.at) first.set(cue.slot, cue);
  }
  return [...first.values()].sort((a, b) => a.at - b.at);
}

/**
 * The sounds of a state's card motions: the cards' own, and a card destroyed or discarded from play as it starts to shake. `was` holds the
 * slot ids of the layout the state moves from. `killed`: a spotlight played the state's attacks and one destroyed its target, so the card
 * that shakes away already had its kill and its death at the hit stop and makes no discard sound.
 */
export function motionCues(motions: ReadonlyMap<string, Motion>, ghosts: readonly Ghost[], slots: readonly CardSlot[], was: ReadonlySet<string>, killed: boolean): SoundCue[] {
  const byId = new Map(slots.map((slot) => [slot.id, slot]));
  const cues: SoundCue[] = [];
  for (const [id, motion] of motions) {
    const cue = cueOf(byId.get(id), motion, !was.has(id));
    if (cue) cues.push(cue);
  }
  // The first card to shake away, when it starts: one that waits for a revealed card (motion/reveal.ts) sounds as it goes, not before.
  const shaken = ghosts.filter((ghost) => ghost.leave === "shake");
  if (!killed && shaken.length > 0) cues.push({ at: Math.min(...shaken.map((ghost) => ghost.delay ?? 0)), slot: "card.discard" });
  return firstOfEach(cues);
}

/** The sounds of a state's token pops, on their own clock: a resource, damage or progress placed, or any token taken off. */
export function fxCues(fx: readonly Fx[]): SoundCue[] {
  const kinds: Record<Fx["delta"]["token"], SoundSlot> = { resources: "token.resource", damage: "token.damage", progress: "token.progress" };
  return firstOfEach(fx.map(({ delta, start }) => ({ at: start, slot: delta.change > 0 ? kinds[delta.token] : "token.remove" })));
}

/**
 * The cues a frame of a clock passes: the indices of `times` (ms on the scaled clock) between the last frame's value `was` and this one's
 * `value` (0 to 1 over `span` ms). Only a frame that moves forward and stops short of the end passes any, so a clock set to 0, jumped to its
 * end by a touch or a skip, or never started plays none; a frame at `jumped`, the value a touch set on a run that waits for taps
 * (reveal-steps.ts), is a jump too, and the next leg's frames play the cues after it.
 */
export function passedCues(value: number, was: number | null | undefined, span: number, times: readonly number[], jumped: number): number[] {
  "worklet";
  const out: number[] = [];
  if (span === 0 || was == null || value <= was || value >= 1 || value === jumped) return out;
  const now = value * span;
  const before = was * span;
  for (let i = 0; i < times.length; i += 1) {
    const at = times[i] ?? 0;
    if (before <= at && now > at) out.push(i);
  }
  return out;
}
