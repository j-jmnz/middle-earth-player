export type ThemeName = "dark" | "light" | "mordor";

export const palette: {
  readonly night: "#030405";
  readonly dusk: "#060708";
  readonly raised: "#0A0C0E";
  readonly raisedTop: "#121518";
  readonly pressed: "#1B1F23";
  readonly glass: "#0C0E11";
  readonly hairline: "#2A3036";
  readonly bone: "#EEF2EC";
  readonly muted: "#A6ADB5";
  readonly faint: "#8D949B";
  readonly danger: "#E8917B";
  readonly accent: "#C4D3C0";
  readonly accentHigh: "#D8E6D2";
  readonly accentDeep: "#6C7F69";
  readonly accentLine: "#5A6E5C";
  readonly onAccent: "#0C1014";
  readonly moon: "#8FA894";
  readonly ok: "#8FBF7A";
  readonly paper: "#121518";
  readonly paperPressed: "#1B1F23";
  readonly paperEdge: "#0C0E11";
  readonly ink: "#EEF2EC";
  readonly inkMuted: "#A6ADB5";
  readonly inkLabel: "#8FA894";
  readonly inkDanger: "#E8917B";
  readonly inkLine: "#6B737A";
  readonly cardPaper: "#E6DCC6";
  readonly cardInk: "#221E17";
  readonly cardInkMuted: "#5C4F3D";
  readonly felt: "#030405";
  readonly feltLight: "#0C0F12";
  readonly threat: "#D35537";
  readonly onThreat: "#FBD9CC";
  readonly threatEdge: "#7A2214";
  readonly glow: "#BED6BA";
  readonly treachery: "#3A221C";
  readonly quest: "#4D545B";
  readonly location: "#4D3A2D";
  readonly objective: "#A68448";
  readonly leadership: "#B06098";
  readonly tactics: "#E03848";
  readonly lore: "#62B02A";
  readonly spirit: "#54A8C0";
  readonly fellowship: "#C9A961";
};

/** Every token as a plain string, so the Daylight palette and the Dark one share one type. */
export type Palette = { readonly [Token in keyof typeof palette]: string };
export const palettes: { readonly dark: Palette; readonly light: Palette; readonly mordor: Palette };
/** One theme's CSS variables, { "--night": "11 10 8", ... }. */
export function themeVars(name: ThemeName): Record<string, string>;
/** Tailwind colors for every token: `rgb(var(--token) / <alpha-value>)`. */
export function themeColors(): Record<keyof Palette, string>;
