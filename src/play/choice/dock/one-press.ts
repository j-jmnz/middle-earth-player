// Rules: none (a table setting). The Confirming choices setting's "One tap" (docs/design-system-table.md, Two taps): a button that arms only
// because nothing is picked (Pass, End planning, Continue, Done, Keep, Commit no one, the pass to the next pause) sends on its first press or first Space.
// A button whose armed line names a loss or gives something up (a caution, Leave undefended, a Response window's Pass, Always use) arms
// as before, with no time limit on its second press (armed-room.ts, armMs). Pure, so a table test reads it.
import type { ConfirmTimeOption } from "../../../ui/table-settings.ts";
import { wordsNow, type Words } from "../../../ui/words/index.ts";
import type { Dock, DockButton } from "../table-choice.ts";
import { nameArmed } from "./armed-room.ts";

/** True when a press on `button` only arms it under this setting: it arms by itself, and One tap does not spare it. */
export function armsFirst(button: Pick<DockButton, "arm" | "plain">, option: ConfirmTimeOption): boolean {
  return button.arm && !(option === "once" && button.plain === true);
}

/** The dock as this setting presents it: the buttons that send on the first press no longer arm, so the hint, the armed line's room and the press agree. A button beside a primary that sends on its first press names itself (`nameArmed`). */
export function withConfirmTime(dock: Dock, option: ConfirmTimeOption, w: Words = wordsNow()): Dock {
  if (option !== "once") return nameArmed(dock, w);
  const sends = (button: DockButton): DockButton => (armsFirst(button, option) ? button : { ...button, arm: false });
  return nameArmed({ ...dock, primary: dock.primary ? sends(dock.primary) : null, secondary: dock.secondary.map(sends) }, w);
}
