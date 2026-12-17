// Stands for the Workers runtime's `cloudflare:workers` in the tests (vitest.config.mts aliases it here): Node has no such module. It keeps what the runtime does for an entrypoint, which is to hand it its `env` and its `ctx`.
export class WorkerEntrypoint<Environment = unknown> {
  protected env: Environment;
  protected ctx: { waitUntil(promise: Promise<unknown>): void };
  constructor(context: unknown, env: Environment) {
    this.ctx = context as { waitUntil(promise: Promise<unknown>): void };
    this.env = env;
  }
}
