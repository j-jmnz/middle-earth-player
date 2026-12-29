// The tokens the table canvas draws with, copied from src/screens/kit/palette.js (docs/design-system.md: src/play cannot import
// src/screens): Ringwraiths (Dark), Rivendell (Light; the Carved Stone handoff, 2026-10-29) and Mordor (2026-12-11). src/screens/kit/play-tokens.test.ts fails when a value
// here drifts from its palette. `tableTokens` is Dark, for the code that is not theme-aware yet; useTableTokens picks the theme's.
// Shared with onThreatPill below, so a change to night (Dark) or onThreat (Light) moves the text on a red pill with it.
import type { ThemeName } from "./theme.ts";

const DARK_NIGHT = "#030405";
const LIGHT_ON_THREAT = "#FFF4EC";

export const tableTokens = {
  night: DARK_NIGHT,
  dusk: "#060708",
  raised: "#0A0C0E",
  // The base of the glass button and capsule (glassSurface): Ringwraiths keeps the old dusk, so the round buttons look as they did when the
  // surfaces went darker (user decision, 2026-12-14).
  glass: "#0C0E11",
  hairline: "#2A3036",
  bone: "#EEF2EC",
  muted: "#A6ADB5",
  faint: "#8D949B",
  accent: "#C4D3C0",
  accentHigh: "#D8E6D2",
  accentLine: "#5A6E5C",
  onAccent: "#0C1014",
  pressed: "#1B1F23",
  paper: "#121518",
  paperPressed: "#1B1F23",
  paperEdge: "#0C0E11",
  ink: "#EEF2EC",
  inkMuted: "#A6ADB5",
  inkLabel: "#8FA894",
  inkDanger: "#E8917B",
  inkLine: "#6B737A",
  cardPaper: "#E6DCC6",
  cardInk: "#221E17",
  cardInkMuted: "#5C4F3D",
  accentDeep: "#6C7F69",
  felt: "#030405",
  feltLight: "#0C0F12",
  threat: "#D35537",
  danger: "#E8917B",
  onThreat: "#FBD9CC",
  threatEdge: "#7A2214",
  glow: "#BED6BA",
  leadership: "#B06098",
  tactics: "#E03848",
  lore: "#62B02A",
  spirit: "#54A8C0",
  // The blue as a text-bearing fill or as text (the other player's chips and name): 4.5:1 against night on every theme; Light darkens it, where the blue of a ring is too pale for label text.
  spiritInk: "#54A8C0",
  fellowship: "#C9A961",
  raisedTop: "#121518",
  moon: "#8FA894",
  ok: "#8FBF7A",
  // The lit top edge of a raised surface (surfaces.ts): bone on Dark, paper on Light, where bone is ink. Not a palette key.
  lit: "#EEF2EC",
  // Not palette keys either: how surfaces.ts builds depth, which differs in kind between the themes (a dark ground lifts a panel with
  // black shadow and a green haze, a light one with a warm brown shade), and the primary's lit top and middle (its foot is accentDeep).
  depth: "dark",
  shade: "#000000",
  primaryTop: "#EEF5EA",
  primaryMid: "#B2C3AD",
  // Not palette keys: the gold of a dock answer that reaches past one window (End planning, the pass to the next pause; docs/design-system-table.md,
  // Two taps). `phase` is its word and armed line on the ground; the filled capsule runs phaseTop, phaseMid, phaseDeep under onPhase.
  phase: "#C9A961",
  phaseTop: "#E6CF92",
  phaseMid: "#C9A961",
  phaseDeep: "#8A6F35",
  onPhase: "#17120A",
  // Not palette keys: the gold ring and pill of the seat that acts, and the ink on the pill (docs/design-system-table.md, Top bar, Two seats). Light's is the dark bronze that reads on its pale ground.
  turn: "#EDBE45",
  onTurn: "#17120A",
  // Not a palette key: the victory pile's gold coin, under dark numbers (onCoin) (canvas/pieces.native.tsx). Light's is paler than its bronze
  // fellowship, so the ink number keeps 4.5:1 (5.9:1 here, 7.4:1 on Dark).
  coin: "#C9A961",
  // Not a palette key: the ink of the Victory number on the coin, the same dark brown in every theme (ink is bone on a dark sheet).
  onCoin: "#221E17",
  // Not palette keys: a sphere resource token's flat disc and count pill, and the ink of its glyph and count (canvas/pieces.native.tsx, TokenArt):
  // the same dark disc and pale ink in every theme, so the token reads alike on the dark and the light felt.
  resourceDisc: "#14171A",
  onResource: "#EEF2EC",
  // Not a palette key: the text on a red pill (the engagement cost, the Lose at 0 pill, an attack number, a danger stage pill): bone on the red fill is 3.6:1 on Dark, so Dark reads night on it (5.0:1) and Light the pale onThreat (5.0:1).
  onThreatPill: DARK_NIGHT,
  // Not palette keys: the spotlight's own colours (src/play/spotlight): a broken shield's ash, a heart lost before the attack (a dark
  // ember), and the warm white of the flash, the ring and the glint.
  ash: "#3A3634",
  ember: "#5A1E14",
  flash: "#FFF1D6",
  // Not a palette key: the burnt brown that darkens a parchment sheet's rim (surfaces.ts, parchmentSurface).
  parchmentRim: "#503719",
  // Not a palette key: "solid" while the phone's Reduce Transparency is on, so surfaces.ts draws every translucent fill opaque (solidTokens).
  veil: "clear",
  // Not a palette key: "red" where a red haze lies under the engagement area's enemies, "none" where the theme's picture already carries the light (Mordor).
  haze: "red",
  // Not a palette key: "none", or the colour of a thin edge round a card drawn as a name on raised night (a missing picture), where raised night would sink into the theme's picture (Mordor).
  edge: "none",
  // Not palette keys: the avatar frames' tints (docs/design-system.md, Avatar tints; src/play/canvas/avatars/avatar-tint.ts). Each master frame is white
  // mist with its opacity from the picture, and the canvas draws it once in the colour of its kind: the hero the brightest, the enemy the warmest,
  // the objective its own, and `avatarGlow` the gold of a frame that asks for the player's eye (clear of the hero's tint and of the theme's accent).
  avatarHero: "#E6EEF0",
  avatarAlly: "#9FB0B4",
  avatarEnemy: "#E0604A",
  avatarLocation: "#A9C4A0",
  avatarObjective: "#B79CDB",
  avatarGlow: "#EDBE45",
} as const;

export type TableToken = keyof typeof tableTokens;
export type TableTokens = { readonly [Token in TableToken]: string };

const lightTableTokens: TableTokens = {
  night: "#E4DCCB",
  dusk: "#EBE3D0",
  raised: "#F2ECDE",
  glass: "#FDFAF2",
  hairline: "#CFC3A8",
  bone: "#1A1D17",
  muted: "#46473B",
  faint: "#5E5D52",
  accent: "#3E5A48",
  accentHigh: "#2C4636",
  accentLine: "#637A69",
  onAccent: "#F7F1E3",
  pressed: "#DED4BF",
  paper: "#E6DCC6",
  paperPressed: "#D2C4A6",
  paperEdge: "#A8977A",
  ink: "#221E17",
  inkMuted: "#5C4F3D",
  inkLabel: "#6B4E1C",
  inkDanger: "#7E2413",
  inkLine: "#4A3A24",
  cardPaper: "#E6DCC6",
  cardInk: "#221E17",
  cardInkMuted: "#5C4F3D",
  accentDeep: "#18271F",
  felt: "#E4DCCB",
  feltLight: "#F2EBDC",
  threat: "#B8432C",
  danger: "#9A3220",
  onThreat: LIGHT_ON_THREAT,
  threatEdge: "#8F2A17",
  glow: "#FFFFFF",
  leadership: "#9A4A82",
  tactics: "#B82A38",
  lore: "#4A8A1C",
  spirit: "#2F7F96",
  spiritInk: "#206880",
  fellowship: "#8F7434",
  raisedTop: "#FDFAF2",
  moon: "#725219",
  ok: "#3B6B2C",
  lit: "#E6DCC6",
  depth: "light",
  shade: "#3C3228",
  primaryTop: "#3F5A4B",
  primaryMid: "#253A2F",
  phase: "#6B4E1C",
  phaseTop: "#8F7434",
  phaseMid: "#6B4E1C",
  phaseDeep: "#4A3A14",
  onPhase: "#FBF5E6",
  turn: "#6B4E1C",
  onTurn: "#FBF5E6",
  coin: "#B8964E",
  onCoin: "#221E17",
  onResource: "#EEF2EC",
  resourceDisc: "#14171A",
  onThreatPill: LIGHT_ON_THREAT,
  ash: "#3A3634",
  ember: "#5A1E14",
  flash: "#FFF1D6",
  parchmentRim: "#503719",
  veil: "clear",
  haze: "red",
  edge: "none",
  avatarHero: "#3E3410",
  avatarAlly: "#4E4A42",
  avatarEnemy: "#7E1E14",
  avatarLocation: "#33492F",
  avatarObjective: "#3A2A5C",
  avatarGlow: "#F0A30A",
};

// Mordor: black stone and red (docs/design-system.md, Color). Its depth is Dark: panels lift with black shadow, and the haze and the lit
// edge take the Eye's fire (accentDeep, accentHigh). The spheres and the card-type fills are Ringwraith's.
const mordorTableTokens: TableTokens = {
  ...tableTokens,
  night: "#050202",
  dusk: "#0E0606",
  raised: "#170A09",
  glass: "#0E0606",
  hairline: "#3A1712",
  bone: "#F4E9E1",
  muted: "#BFA79D",
  faint: "#A08A80",
  accent: "#F2A03A",
  accentHigh: "#FFC56B",
  accentLine: "#A5522A",
  onAccent: "#1C0A04",
  pressed: "#36150F",
  paper: "#26100D",
  paperPressed: "#36150F",
  paperEdge: "#0E0606",
  ink: "#F4E9E1",
  inkMuted: "#BFA79D",
  inkLabel: "#B98474",
  inkDanger: "#FF9A80",
  inkLine: "#8A6A5F",
  cardPaper: "#DCCBAA",
  cardInk: "#1F140F",
  cardInkMuted: "#57402F",
  accentDeep: "#B8501C",
  felt: "#050202",
  feltLight: "#140807",
  threat: "#C42A20",
  danger: "#FF9A80",
  onThreat: "#FFE1DA",
  threatEdge: "#6E0A0A",
  glow: "#FFB36B",
  raisedTop: "#26100D",
  moon: "#B98474",
  ok: "#A9BF86",
  lit: "#F4E9E1",
  primaryTop: "#FFE0AE",
  primaryMid: "#F2A03A",
  phase: "#EBD3A6",
  phaseTop: "#FFF3DA",
  phaseMid: "#EBD3A6",
  phaseDeep: "#A88B5C",
  onPhase: "#1A120A",
  turn: "#FFD23F",
  onTurn: "#1A120A",
  coin: "#EBD3A6",
  onCoin: "#1F140F",
  onResource: "#EEF2EC",
  resourceDisc: "#14171A",
  onThreatPill: "#FFE1DA",
  ash: "#42302B",
  ember: "#6E1E10",
  flash: "#FFF1D6",
  parchmentRim: "#5A2A14",
  haze: "none",
  edge: "#8A3F28",
  avatarHero: "#E2E6EC",
  avatarAlly: "#B79A8C",
  avatarEnemy: "#FF5A2E",
  avatarLocation: "#B9A8C8",
  avatarObjective: "#8FBDB6",
  avatarGlow: "#FFD23F",
};

export const tableTokensByTheme: { readonly dark: TableTokens; readonly light: TableTokens; readonly mordor: TableTokens } = { dark: tableTokens, light: lightTableTokens, mordor: mordorTableTokens };

/** The tokens with Reduce Transparency applied: the same colors, `veil` solid. The two are made once, so a reader's identity check holds. */
const solidTokens: { readonly dark: TableTokens; readonly light: TableTokens; readonly mordor: TableTokens } = { dark: { ...tableTokens, veil: "solid" }, light: { ...lightTableTokens, veil: "solid" }, mordor: { ...mordorTableTokens, veil: "solid" } };

/** The theme's tokens, solid when the phone's Reduce Transparency is on. */
export function tokensFor(theme: ThemeName, reduceTransparency: boolean): TableTokens {
  return reduceTransparency ? solidTokens[theme] : tableTokensByTheme[theme];
}

/** The tokens the combat spotlight's stage draws with: it is always dark, so Light draws Ringwraith's and Mordor its own. */
export function stageTokensFor(theme: ThemeName): TableTokens {
  return theme === "mordor" ? mordorTableTokens : tableTokens;
}

/** A fill's opacity: `alpha`, or 1 under Reduce Transparency (the tokens' `veil`). */
export function fillAlpha(t: TableTokens, alpha: number): number {
  return t.veil === "solid" ? 1 : alpha;
}

/** The red, green and blue bytes (0..255) of a "#RRGGBB" colour. */
export function hexBytes(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** A token at some opacity, so the palette drift test covers tints too (`#RRGGBB` in, `rgba(...)` out). */
export function withAlphaHex(hex: string, alpha: number): string {
  return `rgba(${hexBytes(hex).join(",")},${alpha})`;
}
