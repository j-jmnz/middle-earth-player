// The update server's Worker (docs/architecture.md, Updates for installed apps; docs/releasing.md, Updates for installed apps): an R2 bucket behind updates/answer.ts. Not deployed by any
// workflow until the owner sets it up. It holds no secret and logs nothing. A Worker module exports its handlers and nothing else, so the rules are in answer.ts.
import { answer, type Store } from "./answer.ts";

/** The part of an R2 bucket this reads. */
export type UpdatesBucket = { get: (key: string) => Promise<{ arrayBuffer: () => Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } } | null> };

export interface Env {
  /** The R2 bucket the release workflow fills (updates/wrangler.toml, `r2_buckets`). */
  UPDATES: UpdatesBucket;
}

const storeOf = (bucket: UpdatesBucket): Store => ({
  get: async (key) => {
    const object = await bucket.get(key);
    return object === null ? null : { body: new Uint8Array(await object.arrayBuffer()), type: object.httpMetadata?.contentType ?? null };
  },
});

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const boundary = `mep-${crypto.randomUUID()}`;
    const result = await answer({ method: request.method, path: url.pathname, header: (name) => request.headers.get(name) }, storeOf(env.UPDATES), boundary);
    return new Response(request.method === "HEAD" || result.body === null ? null : new Uint8Array(result.body), { status: result.status, headers: result.headers });
  },
};
