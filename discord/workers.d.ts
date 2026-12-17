// The one module of the Workers runtime the bot imports (no Workers types package is a dependency). A class that extends WorkerEntrypoint and is exported from the Worker's main is what a service binding
// calls with RPC; its methods take and return structured-cloneable values.
declare module "cloudflare:workers" {
  export class WorkerEntrypoint<Environment = unknown> {
    protected env: Environment;
    /** The entrypoint's context: `waitUntil` keeps the Worker running for work that goes on after the call returns. */
    protected ctx: { waitUntil(promise: Promise<unknown>): void };
    constructor(context: unknown, env: Environment);
  }
}
