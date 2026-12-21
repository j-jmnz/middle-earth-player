// A question of `Alert.alert` drawn on the page (docs/design-system-table.md, Gamepad): while a gamepad is in use the browser's own box would stop the page and the pad with it, so the table draws this instead
// (play/chrome/web/page-ask.tsx). alert.ts asks it first.
import type { AlertButton } from "react-native";
import { createStore } from "zustand/vanilla";

import type { AskInPage } from "./alert.ts";
import { padActive } from "./gamepad/pad-store.ts";

export type PageAsk = { title: string; message: string | undefined; buttons: readonly AlertButton[] };

export const pageAsk = createStore<{ ask: PageAsk | null }>()(() => ({ ask: null }));

/** Takes the question while a pad is in use. */
export const askOnPage: AskInPage = (title, message, buttons) => {
  if (!padActive() || buttons.length < 2) return false;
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
