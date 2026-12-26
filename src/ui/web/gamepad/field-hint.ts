// The line under a text field a gamepad entered on a handheld PC (docs/design-system-table.md, Gamepad): how the system's keyboard opens, since the page cannot open it. Steam's opens with Steam + X on a Steam
// Deck and the other handhelds with SteamOS; Windows opens its own when a finger taps the field. It is a line of the page's own, not a component: any field on any screen can get it, and no screen has to know.
import { wordsNow } from "../../words/index.ts";
import { handheld } from "../handheld.ts";

export const FIELD_HINT_ID = "pad-field-hint";
const GAP = 6;

/** Shows the line under the field, or over it where there is no room, until the field is left. Nothing on a computer that is no handheld. */
export function showFieldHint(field: HTMLElement): void {
  const kind = handheld();
  document.getElementById(FIELD_HINT_ID)?.remove();
  if (kind === "none") return;
  const w = wordsNow();
  const line = document.createElement("div");
  line.id = FIELD_HINT_ID;
  line.setAttribute("role", "status");
  line.textContent = kind === "steam" ? w.padFieldSteam : w.padFieldTouch;
  document.body.appendChild(line);
  const at = field.getBoundingClientRect();
  const { height, width } = line.getBoundingClientRect();
  const under = at.bottom + GAP;
  line.style.top = `${under + height <= window.innerHeight ? under : Math.max(0, at.top - GAP - height)}px`;
  line.style.left = `${Math.max(0, Math.min(at.left, window.innerWidth - width))}px`;
  field.addEventListener("blur", () => line.remove(), { once: true });
}
