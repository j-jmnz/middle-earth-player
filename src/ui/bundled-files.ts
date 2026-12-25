// The files Metro found in a packed asset folder, by name: each bundled map (sound/bundled.native.ts, playmats/bundled.native.ts) writes its own literal `require.context`, which Metro needs, and hands it here.
type Context = { keys(): string[]; (id: string): unknown };

/** The context's files whose name, with no folder and no `extension`, `isName` knows, each with its asset module. */
export function bundledFiles<Name extends string>(context: Context, extension: string, isName: (name: string) => name is Name): Partial<Record<Name, number>> {
  const files: Partial<Record<Name, number>> = {};
  for (const key of context.keys()) {
    const name = key.replace(/^\.\//, "").slice(0, -extension.length);
    if (key.endsWith(extension) && isName(name)) files[name] = context(key) as number;
  }
  return files;
}
