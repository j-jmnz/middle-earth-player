// Whether the web app's main pointer is a finger (docs/architecture.md, Web app). A phone or a tablet touches the page, so the app keeps the phone's words there: Tap, Save battery, "on this device" (click-words.ts,
// play/chrome/settings-platform.canvaskit.ts, screens/settings/web/where.ts). The desktop and the browser dev build never count as a finger, whatever the screen. Read once, since the main pointer does not change under a page.
let finger: boolean | null = null;

/** True in the web app's build when its main pointer is coarse. */
export function fingerIsMain(): boolean {
  finger ??= process.env.EXPO_PUBLIC_WEBAPP === "1" && typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  return finger;
}

let touchScreen: boolean | null = null;

/**
 * True where the app keeps the phone's Tap words (click-words.ts): the web app whose main pointer is a finger, and the desktop on a computer with a touchscreen (a
 * handheld such as the Legion Go, whose touchpad makes its main pointer fine). The desktop asks whether any pointer is coarse. Read once, like the main pointer.
 */
export function tapWordsStay(): boolean {
  touchScreen ??= process.env.EXPO_PUBLIC_DESKTOP === "1" && typeof matchMedia === "function" && matchMedia("(any-pointer: coarse)").matches;
  return fingerIsMain() || touchScreen;
}
