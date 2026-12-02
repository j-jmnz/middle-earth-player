// Can this browser run the web app, and how does it install? (docs/architecture.md, Web app; docs/architecture.md, Web app, Browsers) Pure: the user agent and the
// capabilities come in as `BrowserFacts`, so a test reaches every browser. `browserFacts` reads the real page. The check runs before the databases open and before anything is
// saved (src/screens/data/open-databases.canvaskit.ts), and it errs toward opening the app: a browser it cannot place, and one that has what the app needs, always opens it.
//
// What the app needs is what the saves design uses (src/screens/data/web/): cross-origin isolation with SharedArrayBuffer (expo-sqlite's synchronous calls, and the databases' worker),
// workers and WebAssembly (expo-sqlite, CanvasKit), and the origin's private file storage, `navigator.storage.getDirectory()` (the snapshot files, snapshot-store.ts). The sync access
// handle that writes a snapshot exists in a worker only, so the page cannot ask for it; the page's own storage call is what it can check.

/** What the check reads from the page. */
export type BrowserFacts = {
  userAgent: string;
  /** `navigator.platform`: an iPad that asks for the desktop site says "MacIntel". */
  platform: string;
  touchPoints: number;
  /** Opened from the Home Screen or the browser's installed app, not in a tab. */
  standalone: boolean;
  isolated: boolean;
  sharedMemory: boolean;
  workers: boolean;
  wasm: boolean;
  /** The origin's private file storage opens. */
  storage: boolean;
};

export type Browser = "safari" | "chrome" | "edge" | "firefox" | "samsung" | "other";
export type System = "ios" | "android" | "other";

export type Verdict =
  /** A browser inside another app: the player is sent to the real browser before anything is saved. */
  | { kind: "in-app"; app: string; system: System }
  /** A browser without what the app needs. `lacks` names it, for a bug report and for the sentence the screen says; `system` is the system it runs on. */
  | { kind: "cannot-run"; lacks: readonly string[]; system: System }
  | { kind: "run"; browser: Browser; system: System; standalone: boolean };

// The marks an app's own browser leaves in the user agent: the app's name, and what says it. A WebView with no name of its own is "another app".
const IN_APP: readonly (readonly [app: string, mark: RegExp])[] = [
  ["Discord", /Discord/i],
  ["Instagram", /Instagram/i],
  ["Messenger", /Messenger/i],
  ["Facebook", /FBAN|FBAV|FB_IAB|FBIOS|FB4A/],
  ["TikTok", /TikTok|musical_ly|Bytedance/i],
  ["LINE", /\bLine\//],
  ["X", /Twitter/i],
  ["Snapchat", /Snapchat/i],
  ["Pinterest", /Pinterest/i],
  ["LinkedIn", /LinkedInApp/],
  ["WeChat", /MicroMessenger/],
  ["KakaoTalk", /KAKAOTALK/i],
  ["Google", /\bGSA\//],
];

/** Android's WebView puts `wv` in the parenthesis of its user agent; an app's own browser built on it does not name the app. */
const ANDROID_WEBVIEW = /;\s*wv\)/;

function systemOf(facts: BrowserFacts): System {
  if (/iPhone|iPad|iPod/.test(facts.userAgent) || (facts.platform === "MacIntel" && facts.touchPoints > 1)) return "ios";
  if (/Android/i.test(facts.userAgent)) return "android";
  return "other";
}

function browserOf(userAgent: string): Browser {
  if (/Edg(e|A|iOS)?\//.test(userAgent)) return "edge";
  if (/Firefox\/|FxiOS\//.test(userAgent)) return "firefox";
  if (/SamsungBrowser\//.test(userAgent)) return "samsung";
  // Browsers that carry Chrome's mark and their own: "chrome" means the one Google makes (the Android notice names it).
  if (/UCBrowser\/|Vivaldi\/|YaBrowser\/|MiuiBrowser\/|DuckDuckGo\//.test(userAgent)) return "other";
  if (/Chrome\/|CriOS\/|Chromium\//.test(userAgent) && !/OPR\/|OPiOS\//.test(userAgent)) return "chrome";
  if (/Safari\//.test(userAgent) && /Version\//.test(userAgent)) return "safari";
  return "other";
}

/** The app whose browser this is, or null. */
export function inAppName(facts: BrowserFacts): string | null {
  const named = IN_APP.find(([, mark]) => mark.test(facts.userAgent));
  if (named) return named[0];
  return ANDROID_WEBVIEW.test(facts.userAgent) ? "another app" : null;
}

/** What the app needs and the page lacks, by name. */
export function lacking(facts: BrowserFacts): string[] {
  const missing: string[] = [];
  if (!facts.isolated) missing.push("cross-origin isolation");
  if (!facts.sharedMemory) missing.push("shared memory");
  if (!facts.workers) missing.push("workers");
  if (!facts.wasm) missing.push("WebAssembly");
  if (!facts.storage) missing.push("private file storage");
  return missing;
}

/**
 * The verdict for a page. The Home Screen app is never an in-app browser. A named in-app browser is sent out even when it could run the app: what it saves is its own, and it is often deleted.
 * Otherwise a page that lacks what the app needs cannot run it, and every other page opens the app.
 */
export function judge(facts: BrowserFacts): Verdict {
  const system = systemOf(facts);
  if (!facts.standalone) {
    const app = inAppName(facts);
    if (app !== null) return { kind: "in-app", app, system };
  }
  const missing = lacking(facts);
  if (missing.length > 0) return { kind: "cannot-run", lacks: missing, system };
  return { kind: "run", browser: browserOf(facts.userAgent), system, standalone: facts.standalone };
}

/** Whether iOS's own steps (Share, Add to Home Screen) are how this browser installs: any browser on an iPhone or an iPad, in a tab. */
export function needsHomeScreenSteps(verdict: Verdict): boolean {
  return verdict.kind === "run" && verdict.system === "ios" && !verdict.standalone;
}

/**
 * Whether the app from the download is the better way here: any browser that runs the web app and says it is on Android, in a tab or installed to the Home screen.
 * A tablet whose browser asks for the desktop site is not found: Chrome, Samsung Internet and Firefox then send a desktop Linux user agent (`X11; Linux x86_64`), Chrome's client hints report
 * the platform "Linux" and no model, and `navigator.platform` is "Linux x86_64" on every Android and Linux Chrome, so nothing separates it from a Linux laptop with a touch screen
 * (docs/architecture.md, Web app, Browsers).
 */
export function needsAndroidNotice(verdict: Verdict): boolean {
  return verdict.kind === "run" && verdict.system === "android";
}

// The storage probe: a browser that has the call may still refuse it (a private window, a blocked profile), and the open would fail the same way.
async function storageOpens(): Promise<boolean> {
  try {
    if (typeof navigator.storage?.getDirectory !== "function") return false;
    await navigator.storage.getDirectory();
    return true;
  } catch {
    return false;
  }
}

function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || (typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches);
}

/** The facts of the page this runs in. */
export async function browserFacts(): Promise<BrowserFacts> {
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    touchPoints: navigator.maxTouchPoints,
    standalone: isStandalone(),
    isolated: typeof crossOriginIsolated === "boolean" && crossOriginIsolated,
    sharedMemory: typeof SharedArrayBuffer === "function",
    workers: typeof Worker === "function",
    wasm: typeof WebAssembly === "object",
    storage: await storageOpens(),
  };
}

let verdict: Promise<Verdict> | null = null;
let settled: Verdict | null = null;

/** The page's verdict, worked out once. */
export function browserVerdict(): Promise<Verdict> {
  verdict ??= browserFacts().then((facts) => {
    settled = judge(facts);
    return settled;
  });
  return verdict;
}

/** The verdict once it is worked out, null before: what a screen reads, since the open that failed has been awaited. */
export function settledVerdict(): Verdict | null {
  return settled;
}
