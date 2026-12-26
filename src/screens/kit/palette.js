/**
 * Chrome colors for Carved Stone (docs/design-system.md): Ringwraiths, the Dark default, its Light twin Rivendell (user request,
 * 2026-10-29, the Carved Stone handoff) and Mordor (user request, 2026-12-11).
 * Backdrop fog and grit are scene art and live only in backdrop-scenes.ts; the gradients of a surface or a button are built from these
 * tokens in surfaces.ts.
 * The palettes have the same keys, and a key is a role, not a hue: `night` is the page and `bone` is the main text in either one.
 * `palette` is Dark, for the code that runs at build time; the screens read the active one through usePalette (palette-hook.ts).
 */
const dark = {
  // The ground and the floating surfaces: the page, a panel's foot, its base and its lit top, the pressed fill, the dashed rules
  night: "#030405",
  dusk: "#060708",
  raised: "#0A0C0E",
  raisedTop: "#121518",
  pressed: "#1B1F23",
  // The base of the glass button and capsule (glassSurface): Ringwraiths keeps the old dusk, so the round buttons look as they did when the
  // surfaces went darker (user decision, 2026-12-14). Rivendell takes its raisedTop and Mordor its dusk.
  glass: "#0C0E11",
  hairline: "#2A3036",
  // Text on the ground; faint is the floor for words on fog
  bone: "#EEF2EC",
  muted: "#A6ADB5",
  faint: "#8D949B",
  danger: "#E8917B",
  // Wraith-light: the one primary action, the current step, what is selected
  accent: "#C4D3C0",
  accentHigh: "#D8E6D2",
  accentDeep: "#6C7F69",
  accentLine: "#5A6E5C",
  onAccent: "#0C1014",
  // A section's name, so the accent stays for the one thing to do
  moon: "#8FA894",
  // A deck or a loadout that is ready to play, a won scenario
  ok: "#8FBF7A",
  // The sheet: the log, the choice and ask sheets. Ringwraiths draws it as a dark sheet (paper is the lit raised surface, ink the bone text,
  // Rivendell keeps parchment). cardPaper and cardInk stay paper in every theme: a card's printed face is a physical card, not a sheet.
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
  // The table's ground (Skia clear color) and its lit middle
  felt: "#030405",
  feltLight: "#0C0F12",
  // The enemy: threat red as a fill, its deep foot, the text on it
  threat: "#D35537",
  onThreat: "#FBD9CC",
  threatEdge: "#7A2214",
  glow: "#BED6BA",
  treachery: "#3A221C",
  quest: "#4D545B",
  location: "#4D3A2D",
  objective: "#A68448",
  // Sphere pips, sampled from the printed icons
  leadership: "#B06098",
  tactics: "#E03848",
  lore: "#62B02A",
  spirit: "#54A8C0",
  fellowship: "#C9A961",
};

// Rivendell: warm stone and parchment surfaces, dark ink for text, elven green for the accent with cream words on it, amber section
// names, and the spheres darkened so a mark keeps its contrast on the light ground. Paper and ink are parchment and ink here only (user instruction, 2026-12-14); Ringwraiths and Mordor draw their sheets dark.
const light = {
  night: "#E4DCCB",
  dusk: "#EBE3D0",
  raised: "#F2ECDE",
  raisedTop: "#FDFAF2",
  pressed: "#DED4BF",
  glass: "#FDFAF2",
  hairline: "#CFC3A8",
  bone: "#1A1D17",
  muted: "#46473B",
  faint: "#5E5D52",
  danger: "#9A3220",
  accent: "#3E5A48",
  accentHigh: "#2C4636",
  accentDeep: "#18271F",
  accentLine: "#637A69",
  onAccent: "#F7F1E3",
  moon: "#725219",
  ok: "#3B6B2C",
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
  felt: "#E4DCCB",
  feltLight: "#F2EBDC",
  threat: "#B8432C",
  onThreat: "#FFF4EC",
  threatEdge: "#8F2A17",
  glow: "#FFFFFF",
  treachery: "#3A221C",
  quest: "#4D545B",
  location: "#4D3A2D",
  objective: "#A68448",
  leadership: "#9A4A82",
  tactics: "#B82A38",
  lore: "#4A8A1C",
  spirit: "#2F7F96",
  fellowship: "#8F7434",
};

// Mordor: black stone with red in every tone. The Eye's fire is the accent (pale and bright), the enemy's blood is deep red, and its
// sheets are dark red stone with bone words. Its depth is Dark, so every surface draws its Dark side with these tokens. The spheres, the card-type fills and
// the objective gold are Ringwraith's.
const mordor = {
  night: "#050202",
  dusk: "#0E0606",
  raised: "#170A09",
  raisedTop: "#26100D",
  pressed: "#36150F",
  glass: "#0E0606",
  hairline: "#3A1712",
  bone: "#F4E9E1",
  muted: "#BFA79D",
  faint: "#A08A80",
  danger: "#FF9A80",
  accent: "#F2A03A",
  accentHigh: "#FFC56B",
  accentDeep: "#B8501C",
  accentLine: "#A5522A",
  onAccent: "#1C0A04",
  moon: "#B98474",
  ok: "#A9BF86",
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
  felt: "#050202",
  feltLight: "#140807",
  threat: "#C42A20",
  onThreat: "#FFE1DA",
  threatEdge: "#6E0A0A",
  glow: "#FFB36B",
  treachery: dark.treachery,
  quest: dark.quest,
  location: dark.location,
  objective: dark.objective,
  leadership: dark.leadership,
  tactics: dark.tactics,
  lore: dark.lore,
  spirit: dark.spirit,
  fellowship: dark.fellowship,
};

const palettes = { dark, light, mordor };
const palette = dark;

/** "#RRGGBB" as the "r g b" channels a CSS variable holds, so `rgb(var(--night) / <alpha-value>)` takes an opacity. */
function channels(hex) {
  const value = parseInt(hex.slice(1), 16);
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
}

/** The CSS variables of one theme, { "--night": "11 10 8", ... }: NativeWind `vars()` in the root layout, and the :root block of global.css for Dark. */
function themeVars(name) {
  const vars = {};
  for (const [token, hex] of Object.entries(palettes[name])) vars[`--${token}`] = channels(hex);
  return vars;
}

/** Tailwind colors: every palette key, read from its variable, so one class paints both themes. */
function themeColors() {
  const colors = {};
  for (const token of Object.keys(dark)) colors[token] = `rgb(var(--${token}) / <alpha-value>)`;
  return colors;
}

module.exports = { palette, palettes, themeVars, themeColors };
