// The name of the BroadcastChannel the smoke's diagnostic worker reports its steps on (diagnostic-worker.ts). The real worker (webapp/sw) never holds this string: worker-file.test.ts checks it.
export const TRACE_CHANNEL = "mep-diagnostic-worker";

/** One step the diagnostic worker took: when (ms since the epoch), in which worker instance, what, for which URL, how it ended, and how long it took. */
export type TraceStep = { at: number; instance: string; op: string; url: string; outcome: string; ms: number };
