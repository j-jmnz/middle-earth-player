// Which tab is in front, by its place among the tabs (src/screens/nav/tab-bar.canvaskit.tsx sets it): react-native-web writes no `aria-selected` from the bar's `accessibilityState`, so the page itself does not say.
let front = 0;

export function setHubTab(index: number): void {
  front = index;
}

export const hubTab = (): number => front;
