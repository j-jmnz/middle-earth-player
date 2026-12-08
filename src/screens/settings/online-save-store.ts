// What the Online save group shows, held outside the component so a page shown again while a control is under way still gets its outcome (docs/architecture.md, Accounts). Work runs one piece
// at a time, so a page that opens while a claim is collected reads what the claim left. The session itself is session.ts's store; this one holds the read of the online save, the sentence and the busy flag.
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import type { Say } from "../account/words";
import { EMPTY_VIEW, type OnlineView } from "./online-save-plan";
import type { Outcome } from "./online-save-run";

export type Shown = { view: OnlineView; said: Say | null; busy: boolean };

export const onlineStore = createStore<Shown>()(() => ({ view: EMPTY_VIEW, said: null, busy: false }));

/** A field of what is shown. The selector returns a field, which is the same object until it changes. */
export function useShown<T>(select: (shown: Shown) => T): T {
  return useStore(onlineStore, select);
}

/** A control was pressed: the last sentence goes and the buttons wait. */
export const pressed = (): void => onlineStore.setState({ busy: true, said: null });

// An outcome shows its sentence; the page opening (`keepSaid`) says nothing of its own and leaves the sentence of the control before it.
const applyOutcome = (outcome: Outcome, keepSaid: boolean): void => onlineStore.setState((shown) => ({ view: outcome.view, said: keepSaid ? shown.said : outcome.say, busy: false }));

let chain: Promise<void> = Promise.resolve();

/** Runs `work` after the work before it, and shows its outcome. A piece that throws is logged and does not stop the next. */
export function enqueue(work: () => Promise<Outcome>, options: { keepSaid?: boolean } = {}): Promise<void> {
  chain = chain
    .then(work)
    .then((outcome) => applyOutcome(outcome, options.keepSaid === true))
    .catch((error: unknown) => {
      console.warn(`The online save group failed: ${error instanceof Error ? error.message : "unknown error"}`);
      onlineStore.setState({ busy: false });
    });
  return chain;
}
