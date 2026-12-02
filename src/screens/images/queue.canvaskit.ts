// The picture queue on the web and the desktop (queue.ts is the stub the desktop and the dev browser build use; metro.config.js serves this file in its place on the web platform only). Outside
// the web app's build it is that stub. In the web app's build the queue fills the large-file cache (web/controller.ts): the pictures the screens and the table ask for, and what a briefing, a campaign
// and a saved deck will show (docs/plans/pwa-iphone-ipad.md, Pictures without a search). The phone's own queue downloads into its documents folder; the web app bundles every picture and only
// keeps them on the device, so a card with none kept is drawn as its text (scan-map.canvaskit.ts).
import { webAppBuild } from "../nav/webapp";
import type { ImageDownloadRequest, ImageQueueStatus } from "./policy";
import { requestFromScreens } from "./web/controller";

const emptyQueueStatus: ImageQueueStatus = { pending: 0, active: 0, failures: {}, pauseEntries: 0 };

// The root layout starts the phone's queue only off the web; the web app's starts with the table settings (settings/store.canvaskit.ts).
export function startImageDownloads(_user: unknown): void {}

export function enqueueImageDownloads(jobs: readonly ImageDownloadRequest[]): void {
  if (webAppBuild()) requestFromScreens(jobs.map((job) => ({ code: job.code, first: job.first })));
}

// The status of the phone's own queue: the web app shows its queue where it works (the campaign tile, the Pictures page), not here.
export function imageQueueStatus(): ImageQueueStatus {
  return emptyQueueStatus;
}

export function readImageQueueStatus(): ImageQueueStatus {
  return emptyQueueStatus;
}

export function subscribeImageQueue(_listener: () => void): () => void {
  return () => {};
}
