// The phone-only files and the rule that a desktop change leaves them as they were (docs/architecture.md, Screens).

/** A file only the phone bundle holds: a platform-suffixed file, the native modules and the native app config. */
export function isPhoneOnly(file: string): boolean {
  if (/\.(native|ios|android)\.[^/]+$/.test(file)) return true;
  if (file.startsWith("modules/") || file.startsWith("plugins/")) return true;
  return ["app.json", "app.config.js", "eas.json"].includes(file);
}

/** A file that only the desktop and web build holds, or the Metro config that decides what each bundle holds: a change touching one is desktop work. */
export function isDesktopWork(file: string): boolean {
  if (file === "metro.config.js" || file.startsWith("desktop/") || file.startsWith("src/ui/skia/")) return true;
  return /\.canvaskit\.[^/]+$/.test(file) || /^src\/(.+\/)?web\//.test(file);
}

/** The phone-only files among `changed`, when `changed` holds desktop work; none otherwise. */
export function phoneFilesTouchedByDesktop(changed: readonly string[]): string[] {
  if (!changed.some(isDesktopWork)) return [];
  return changed.filter(isPhoneOnly);
}

/**
 * The reason a branch gives for changing the phone on purpose: the first `Phone-change: <reason>` line in its commit messages (`git log --format=%B <merge-base>..HEAD`), or
 * null when no commit declares one. A branch that declares it is not held by the two phone checks (docs/architecture.md, Screens; user instruction, 2026-12-06).
 */
export function phoneChangeDeclared(messages: string): string | null {
  for (const line of messages.split(/\r?\n/)) {
    const found = /^Phone-change:\s*(\S.*)$/.exec(line);
    if (found?.[1] !== undefined) return found[1].trim();
  }
  return null;
}
