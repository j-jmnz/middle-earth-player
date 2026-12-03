// The entry of the smoke's diagnostic worker (diagnostic-worker.ts): the trace first, then the real worker.
import "./diagnostic-worker-trace.ts";
import "../../webapp/sw/worker.ts";
