// The parts of `cloudflare:test` and the Workers runtime the shell tests use (the plugin's own types need the Workers types package, which is not a dependency of the app).
declare module "cloudflare:test" {
  export const env: import("../env.ts").Env & { DESK: { snapshot(): Promise<{ rows: import("../types.ts").RoomRow[]; deleted: string[]; wrong: string[] }> } };
  export function evictDurableObject(stub: unknown, options?: { webSockets?: "close" | "hibernate" }): Promise<void>;
  export function runDurableObjectAlarm(stub: unknown): Promise<boolean>;
  export function runInDurableObject<R>(stub: unknown, callback: (instance: unknown, state: import("../env.ts").ObjectState) => R | Promise<R>): Promise<R>;
  export const SELF: { fetch(input: string | Request, init?: RequestInit): Promise<Response> };
}
