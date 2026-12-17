// The part of the Workers runtime the room server imports besides `WorkerEntrypoint` (declared in discord/workers.d.ts; no Workers types package is a dependency). A class that extends `DurableObject` and is
// exported from the Worker's main is a Durable Object class; its public methods are callable over RPC.
declare module "cloudflare:workers" {
  export class DurableObject<Environment = unknown> {
    protected ctx: import("./env.ts").ObjectState;
    protected env: Environment;
    constructor(ctx: import("./env.ts").ObjectState, env: Environment);
  }
}

// The runtime's globals the room server uses. `WebSocketPair` makes the two ends of a socket; `WebSocketRequestResponsePair` is the Hibernation API's automatic answer, which a sleeping object gives without waking.
declare class WebSocketPair {
  0: import("./env.ts").RoomSocket;
  1: import("./env.ts").RoomSocket;
}
declare class WebSocketRequestResponsePair {
  constructor(request: string, response: string);
}
