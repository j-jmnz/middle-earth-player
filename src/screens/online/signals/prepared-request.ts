// The dock while an answer is prepared (docs/design-system-table.md, Live signals): the waiting title, what is prepared and when it goes, and a button that clears it. The buttons of the request the dock already had (Remind on
// Discord) stay, and the clear button joins them. Pure.
import type { DockButton } from "../../../play/choice/table-choice";
import { PREPARE_CLEAR, preparedNote } from "../../../play/words/online/signals";
import type { OnlineRequest } from "../../table/online-bits";

export const PREPARED_CLEAR_ID = "online-prepared-clear";

export function preparedRequest(args: { title: string | null; what: string; base: OnlineRequest | null; clear: () => void }): OnlineRequest {
  const { title, what, base, clear } = args;
  const button: DockButton = { label: PREPARE_CLEAR, action: { kind: "close" }, arm: false, testID: PREPARED_CLEAR_ID };
  return {
    title: base?.title ?? title ?? "",
    primary: base?.primary ?? null,
    secondary: [button, ...(base?.secondary ?? [])],
    answer: (pressed) => (pressed.testID === PREPARED_CLEAR_ID ? clear() : base?.answer(pressed)),
    note: preparedNote(what),
    ...(base?.why ? { why: base.why } : {}),
    ...(base?.problem ? { problem: base.problem } : {}),
  };
}
