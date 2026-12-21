// The request that reads a bucket object from Cloudflare's API (bucket-api.ts), over a fake `fetch`: no request leaves the test.
import { describe, expect, it } from "vitest";

import { API, hasKey, listKeys, objectBody, type ApiFetch } from "./bucket-api.ts";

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

describe("listKeys", () => {
  const page = (keys: string[], cursor?: string) => ({ status: 200, body: JSON.stringify({ success: true, result: keys.map((key) => ({ key })), result_info: cursor ? { cursor, is_truncated: true } : null }) });

  it("lists every key under the prefix, page after page, with the token", async () => {
    const { doFetch, asked } = fake([page(["es/a", "es/b"], "next one"), page(["es/c"])]);
    expect([...(await listKeys("ringsplayer-language", "es/", ACCOUNT, doFetch, []))]).toEqual(["es/a", "es/b", "es/c"]);
    const base = `${API}/accounts/account/r2/buckets/ringsplayer-language/objects?prefix=es%2F&per_page=1000`;
    expect(asked).toEqual([
      { url: base, authorization: "Bearer secret-token" },
      { url: `${base}&cursor=next%20one`, authorization: "Bearer secret-token" },
    ]);
  });

  it("lists the whole bucket for an empty prefix, with no prefix in the request", async () => {
    const { doFetch, asked } = fake([page(["a", "b"])]);
    expect([...(await listKeys("ringsplayer-fan-made", "", ACCOUNT, doFetch, []))]).toEqual(["a", "b"]);
    expect(asked.map((each) => each.url)).toEqual([`${API}/accounts/account/r2/buckets/ringsplayer-fan-made/objects?per_page=1000`]);
  });

  it("says whether one key is held from a listing of that key, never from a longer key that starts with it", async () => {
    const { doFetch, asked } = fake([page(["abc"]), page(["abcd"]), page([])]);
    expect(await hasKey("bucket", "abc", ACCOUNT, doFetch, [])).toBe(true);
    expect(await hasKey("bucket", "abc", ACCOUNT, doFetch, [])).toBe(false);
    expect(await hasKey("bucket", "abc", ACCOUNT, doFetch, [])).toBe(false);
    expect(asked[0]?.url).toBe(`${API}/accounts/account/r2/buckets/bucket/objects?prefix=abc&per_page=1000`);
    await expect(hasKey("bucket", "abc", ACCOUNT, fake([{ status: 404 }]).doFetch, [])).rejects.toThrow(/no bucket bucket/);
  });

  it("waits and asks again after a 429", async () => {
    const { doFetch, asked } = fake([{ status: 429 }, page(["de/a"])]);
    expect([...(await listKeys("bucket", "de/", ACCOUNT, doFetch, [0]))]).toEqual(["de/a"]);
    expect(asked).toHaveLength(2);
  });

  it("throws on a bucket that does not exist and on a page that is not a listing, never reading either as empty", async () => {
    await expect(listKeys("bucket", "es/", ACCOUNT, fake([{ status: 404 }]).doFetch, [])).rejects.toThrow(/no bucket bucket/);
    await expect(listKeys("bucket", "es/", ACCOUNT, fake([{ status: 200, body: JSON.stringify({ success: false, errors: [] }) }]).doFetch, [])).rejects.toThrow(/not a listing/);
  });

  it("throws once the waits are spent", async () => {
    await expect(listKeys("bucket", "es/", ACCOUNT, fake([{ status: 429 }, { status: 429 }]).doFetch, [0])).rejects.toThrow(/could not read the listing of bucket\/es\/ \(status 429\)/);
  });
});
