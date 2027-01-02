// A question of `Alert.alert` drawn on the page (docs/design-system-table.md, Gamepad): while a gamepad is in use the browser's own box would stop the page and the pad with it, so the table draws this instead
// (play/chrome/web/page-ask.tsx). alert.ts asks it first.
import type { AlertButton } from "react-native";
import { createStore } from "zustand/vanilla";

import type { AskInPage } from "./alert.ts";
import { padActive } from "./gamepad/pad-store.ts";

export type PageAsk = { title: string; message: string | undefined; buttons: readonly AlertButton[] };

export const pageAsk = createStore<{ ask: PageAsk | null }>()(() => ({ ask: null }));

// The sheets mounted to draw a question (page-ask.tsx, on the table). With none, the browser's box asks: a question nothing draws could not be answered.
let sheets = 0;

/** Says a sheet is there to draw the question; the answer takes it back. */
export function hostPageAsk(): () => void {
  sheets += 1;
  return () => {
    sheets -= 1;
  };
}

/** Takes the question while a pad is in use and a sheet can draw it. */
export const askOnPage: AskInPage = (title, message, buttons) => {
  if (sheets === 0 || !padActive() || buttons.length < 2) return false;
  pageAsk.setState({ ask: { title, message, buttons } });
  return true;
};

/** Closes the question with an answer; none is its cancel. */
export function answerPageAsk(button?: AlertButton): void {
  const { ask } = pageAsk.getState();
  if (ask === null) return;
  pageAsk.setState({ ask: null });
  (button ?? ask.buttons.find((each) => each.style === "cancel"))?.onPress?.();
}
