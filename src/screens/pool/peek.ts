// The card a resting pointer shows in the Cards tab's detail pane (docs/design-system.md, Card pool). The pointer is the web's and the
// desktop's (web/peek.canvaskit.ts, served in place of this file there): elsewhere nothing is ever peeked at.

/** What a grid card and the pane tell the peek about the pointer, and what a click or Escape does to it. */
export type Peek = {
  enter: (code: string) => void;
  leave: () => void;
  stay: () => void;
  dismiss: () => void;
  /** The grid's list changed: a card no longer in it gives no hover-out, so it leaves the pane here. */
  listed: (cards: readonly { code: string }[]) => void;
};

export const peek: Peek | null = null;

/** The card the pointer rested on, or null for none. */
export function usePeekedCard(): string | null {
  return null;
}
