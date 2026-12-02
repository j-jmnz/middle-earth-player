// The WebKit every Playwright script that takes `--browser webkit` launches: Playwright's own build of Safari's engine, installed with `pnpm exec playwright install webkit`. It is the
// engine and not iOS: no Home Screen, no iOS memory limits, no iOS storage rules, so it catches a header or API Chromium accepts and Safari refuses, and the device checks stay the user's.
import { existsSync } from "node:fs";

import { webkit, type Browser, type LaunchOptions } from "playwright";

export async function launchWebkit(options: LaunchOptions = {}): Promise<Browser> {
  if (!existsSync(webkit.executablePath())) throw new Error("No WebKit: run `pnpm exec playwright install webkit` once (Linux also needs its libraries: add --with-deps)");
  return webkit.launch(options);
}
