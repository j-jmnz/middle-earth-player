import type { Backend } from "../fan-made/run";

// The platform's file system and network for the Italian downloads. This file is the build with neither (tests, the browser dev build): no backend, so nothing is offered. backend.native.ts is the
// phone's; backend.canvaskit.ts is the web platform's, a backend over the large-file cache (web-backend.ts) in the web app and over the desktop shell's `languagePictures` there; metro.config.js serves each in its place.
export const languageBackend: Backend | null = null;
