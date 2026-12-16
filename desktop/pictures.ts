// Whether this shell's installer bundles every picture (docs/releasing.md, Full builds). `pnpm desktop pack` with PICTURES=full sets it when it bundles the shell (scripts/desktop/shell.ts,
// bundleShell, esbuild's `define`); in a checkout, a test and every other build the name is not defined and the shell is lean. A full shell takes no update: the update is lean and would
// leave its pictures out, so a full install is updated by installing the next full build.
declare const __DESKTOP_PICTURES__: string | undefined;

export const FULL_PICTURES: boolean = typeof __DESKTOP_PICTURES__ === "string" && __DESKTOP_PICTURES__ === "full";
