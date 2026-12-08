import type { Backend } from "../fan-made/run";

// The platform's file system and network for the official downloads. This file is the build with neither (tests, the browser dev build, the web app, which has its own queue in images/web): no backend,
// so nothing is offered. backend.native.ts is the phone's and backend.canvaskit.ts the desktop app's; metro.config.js serves each in its place.
export const officialBackend: Backend | null = null;
