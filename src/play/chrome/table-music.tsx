// The open table's music, the engagement sound and the reveal, shuffle, deal and notice sounds (docs/design-system-table.md, Sound), mounted by the table's routes beside the table view: its scenario's calm loop, and its combat loop while a fight is on, or the player's own piece for either (src/ui/sound/scenario-music.ts). A fight
// is an attack resolving or waiting to (in any phase), or the Combat phase with an enemy engaged with a seat; a spotlight still playing
// the last attack keeps it on until the attack has shown. An empty Combat phase stays calm, and a game that has ended plays its calm loop
// under the outcome. Leaving the table hands the music back to the menu's loop (the root layout's route rule, src/screens/nav/route-music.ts).
import { useEffect } from "react";
import { useStore } from "zustand";

import { setTableMusic } from "../../ui/sound/music.ts";
import { isBundledPiece } from "../../ui/sound/playlist.ts";
import { standardMusic } from "../../ui/sound/scenario-music.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { useSpotlightHold } from "../spotlight/use-spotlight.ts";
import type { TableStore } from "../store/store.ts";
import { combatMusic, newlyEngaged } from "./combat-music.ts";
import { momentSounds } from "./moment-sounds.ts";
import { SCREEN_SOUNDS, TABLE_SOUNDS } from "../../ui/sound/slots.ts";
import { playSound, primeSounds } from "../../ui/sound/sound.ts";
import { useSkippedStrikes } from "../spotlight/strike-play.ts";

/** The table's music, mounted beside the table view by its routes (src/screens/routes/table, standalone/table); it draws nothing. */
export function TableMusic({ store }: { store: TableStore }): null {
  useTableMusic(store);
  // The sounds of the attacks a skipped spotlight did not play (strike-play.ts).
  useSkippedStrikes(store);
  useEngageSound(store);
  useMomentSounds(store);
  useTableSounds();
  return null;
}

// The sounds the table plays most are loaded while it shows, so each starts with no load, and the screens' sounds when it closes or is
// hidden under a screen opened from it (sound.ts, primeSounds). Shown again by Activity, the table loads its own again.
function useTableSounds(): void {
  useEffect(() => {
    primeSounds(TABLE_SOUNDS);
    return () => primeSounds(SCREEN_SOUNDS);
  }, []);
}

// A deck shuffled in by an accepted intent (moment-sounds.ts) sounds as the state is accepted, as the engagement does: under reduced motion too, and an Undo's restored state is quiet.
function useMomentSounds(store: TableStore): void {
  useEffect(() => store.subscribe((state, before) => {
    const moment = state.moment;
    if (moment === before.moment || moment?.kind !== "sent") return;
    for (const slot of momentSounds(moment.steps)) playSound(slot);
  }), [store]);
}

// An enemy engaging a seat sounds as the state that engages it is accepted, under reduced motion too; an Undo's restored state is quiet (sound.ts).
function useEngageSound(store: TableStore): void {
  useEffect(() => store.subscribe((state, before) => {
    if (newlyEngaged(before.game, state.game)) playSound("combat.engage");
  }), [store]);
}

export function useTableMusic(store: TableStore): void {
  const scenario = useStore(store, (state) => state.game.scenarioId);
  const fight = useStore(store, (state) => combatMusic(state.game));
  const spotlit = useSpotlightHold(store);
  const slot = fight || spotlit ? "fight" : "calm";
  const chosen = useStore(tableSettings, (state) => state.settings.scenarioMusic[scenario]?.[slot]);
  // A piece the bundle does not carry counts as no choice.
  const own = chosen != null && isBundledPiece(chosen);
  const loop = own ? chosen : standardMusic(scenario, slot);
  // Shown again by Activity, the table takes the music back; hidden, it keeps it (a rule or a card page opened over the table).
  useEffect(() => {
    setTableMusic(loop, own);
  }, [loop, own]);
}
