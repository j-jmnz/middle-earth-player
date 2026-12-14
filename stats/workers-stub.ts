// Stands for the Workers runtime's `cloudflare:workers` in the tests (vitest.config.mts aliases it here): Node has no such module. It keeps what the runtime does for an entrypoint, which is to hand it its `env`.
export class WorkerEntrypoint<Environment = unknown> {
  protected env: Environment;
  constructor(_context: unknown, env: Environment) {
    this.env = env;
  }
}
