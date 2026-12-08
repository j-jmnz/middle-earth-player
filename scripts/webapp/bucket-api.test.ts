// The request that reads a bucket object from Cloudflare's API (bucket-api.ts), over a fake `fetch`: no request leaves the test.
import { describe, expect, it } from "vitest";

import { API, objectBody, type ApiFetch } from "./bucket-api.ts";

const ACCOUNT = { id: "account", token: "secret-token" };

type Answer = { status: number; body?: string } | Error;

function fake(answers: Answer[]): { doFetch: ApiFetch; asked: { url: string; authorization: string | undefined }[] } {
  const asked: { url: string; authorization: string | undefined }[] = [];
  const doFetch: ApiFetch = (url, init) => {
    asked.push({ url, authorization: init.headers["Authorization"] });
    const answer = answers.shift();
    if (!answer) throw new Error("no answer left");
    if (answer instanceof Error) return Promise.reject(answer);
    const bytes = new TextEncoder().encode(answer.body ?? "");
    return Promise.resolve({ status: answer.status, arrayBuffer: () => Promise.resolve(bytes.buffer as ArrayBuffer), text: () => Promise.resolve(answer.body ?? "") });
  };
  return { doFetch, asked };
}

describe("objectBody", () => {
  it("asks the API for the object as Wrangler does, with the token", async () => {
    const { doFetch, asked } = fake([{ status: 200, body: "picture" }]);
    const body = await objectBody("ringsplayer-fan-made", "abc123", ACCOUNT, doFetch);
    expect(new TextDecoder().decode(body ?? new Uint8Array())).toBe("picture");
    expect(asked).toEqual([{ url: `${API}/accounts/account/r2/buckets/ringsplayer-fan-made/objects/abc123`, authorization: "Bearer secret-token" }]);
  });

  it("answers null for an object the bucket lacks", async () => {
    const { doFetch, asked } = fake([{ status: 404 }]);
    expect(await objectBody("bucket", "key", ACCOUNT, doFetch)).toBeNull();
    expect(asked).toHaveLength(1);
  });

  it("tries again after a dropped connection, 429 and 5xx", async () => {
    const { doFetch, asked } = fake([new Error("socket hang up"), { status: 429 }, { status: 503 }, { status: 200, body: "ok" }]);
    expect(await objectBody("bucket", "key", ACCOUNT, doFetch, [0, 0, 0])).not.toBeNull();
    expect(asked).toHaveLength(4);
  });

  it("throws when every attempt fails, never reading it as a missing object", async () => {
    const { doFetch } = fake([{ status: 500 }, { status: 500 }]);
    await expect(objectBody("bucket", "key", ACCOUNT, doFetch, [0])).rejects.toThrow("Cloudflare could not read bucket/key (status 500)");
  });

  it("throws at once on a refused token, with what the API said and without the token", async () => {
    const { doFetch, asked } = fake([{ status: 403, body: '{"errors":[{"code":10000,"message":"Authentication error"}]}' }]);
    const failure = await objectBody("bucket", "key", ACCOUNT, doFetch, [0, 0]).catch((error: unknown) => error);
    expect(String(failure)).toContain("status 403");
    expect(String(failure)).toContain("Authentication error");
    expect(String(failure)).not.toContain(ACCOUNT.token);
    expect(asked).toHaveLength(1);
  });
});
