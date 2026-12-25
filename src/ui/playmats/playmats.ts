// The official playmats a player may lay under the table (docs/design-system.md, Backdrops, Playmats; user request, issue 550): the five that Fantasy Flight Games
// printed for the game in 2018, by id. The pictures are not in git: `pnpm assets playmats` fetches and grades them into assets/playmats, one file for the dark
// themes and one for Rivendell, and a bundle packed without them offers none (bundled.ts).
import type { ThemeName } from "../theme";

export const PLAYMATS = ["fellowship", "hobbit", "flame-of-the-west", "black-riders", "on-the-doorstep"] as const;
export type Playmat = (typeof PLAYMATS)[number];

/** The two grades of a mat: `dark` falls to night for Ringwraith and Mordor, `light` fades into Rivendell's parchment. */
export const MAT_TONES = ["dark", "light"] as const;
export type MatTone = (typeof MAT_TONES)[number];
/** The grade each theme lays: Mordor's night takes the dark one. */
export const matToneOf = { dark: "dark", light: "light", mordor: "dark" } as const satisfies Record<ThemeName, MatTone>;

/** A packed file's name with no extension: `<mat>-<tone>`. */
export type MatFile = `${Playmat}-${MatTone}`;
export const matFile = (mat: Playmat, tone: MatTone): MatFile => `${mat}-${tone}`;

const FILES: ReadonlySet<string> = new Set(PLAYMATS.flatMap((mat) => MAT_TONES.map((tone) => matFile(mat, tone))));
export const isMatFile = (name: string): name is MatFile => FILES.has(name);

export type MatFiles = Partial<Record<MatFile, number>>;

/** The mats a bundle carries in both tones, in the order of PLAYMATS: what the setting offers. */
export function matsIn(files: MatFiles): readonly Playmat[] {
  return PLAYMATS.filter((mat) => MAT_TONES.every((tone) => files[matFile(mat, tone)] !== undefined));
}

/** The asset module of the mat a table draws, or null for the theme's own background: the setting's default, or a mat this bundle does not carry. */
export function matAsset(files: MatFiles, chosen: Playmat | "theme", tone: MatTone): number | null {
  if (chosen === "theme" || !matsIn(files).includes(chosen)) return null;
  return files[matFile(chosen, tone)] ?? null;
}
