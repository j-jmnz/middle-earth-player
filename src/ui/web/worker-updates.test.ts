import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SKIP_WAITING_MESSAGE } from "./offline-cache";
import {
  applyWorkerUpdate,
  askWorkerNow,
  closeWorkerOffer,
  REGISTER_DELAY_MS,
  SAVE_WAIT_MS,
  resetWorkerUpdates,
  setGameOnScreen,
  startWorkerUpdates,
  UPDATE_EVERY_MS,
  workerUpdates,
  type ContainerLike,
  type RegistrationLike,
  type WorkerHost,
  type WorkerLike,
} from "./worker-updates";

class Emitter {
  private listeners = new Map<string, Set<() => void>>();
  addEventListener(type: string, listener: () => void): void {
    (this.listeners.get(type) ?? this.listeners.set(type, new Set()).get(type))?.add(listener);
  }
  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }
  emit(type: string): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener();
  }
  count(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}

class FakeWorker extends Emitter implements WorkerLike {
  state = "installing";
  messages: unknown[] = [];
  postMessage(message: unknown): void {
    this.messages.push(message);
  }
  become(state: string): void {
    this.state = state;
    this.emit("statechange");
  }
}

class FakeRegistration extends Emitter implements RegistrationLike {
  installing: FakeWorker | null = null;
  waiting: FakeWorker | null = null;
  updates = 0;
  update = async (): Promise<void> => {
    this.updates += 1;
  };
}

class FakeContainer extends Emitter implements ContainerLike {
  controller: unknown = null;
  registered: { url: string; options: unknown }[] = [];
  registration = new FakeRegistration();
  async register(url: string, options: { scope: string; updateViaCache: "none" }): Promise<RegistrationLike> {
    this.registered.push({ url, options });
    return this.registration;
  }
}

let workers: FakeContainer;
let reloads: number;
let visible: (() => void) | null;
// What the host says about the saves' copy: by default it is in storage already.
let saved: () => Promise<void>;
let stop: () => void;

function start(): void {
  const host: WorkerHost = {
    workers,
    reload: () => {
      reloads += 1;
    },
    saved: () => saved(),
    onVisible: (listener) => {
      visible = listener;
      return () => {
        visible = null;
      };
    },
  };
  stop = startWorkerUpdates(host, () => undefined);
}

/** Lets the reload that waits for the saves' copy run. */
async function settled(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

async function registered(): Promise<void> {
  await vi.advanceTimersByTimeAsync(REGISTER_DELAY_MS);
}

beforeEach(() => {
  vi.useFakeTimers();
  resetWorkerUpdates();
  workers = new FakeContainer();
  reloads = 0;
  visible = null;
  saved = () => Promise.resolve();
});

afterEach(() => {
  stop?.();
  vi.useRealTimers();
});

describe("registering the worker", () => {
  it("registers after the first paint's delay, at the root, with the script always asked for", async () => {
    start();
    expect(workers.registered).toEqual([]);
    await registered();
    expect(workers.registered).toEqual([{ url: "/sw.js", options: { scope: "/", updateViaCache: "none" } }]);
  });

  it("does nothing in a browser without service workers", () => {
    const host: WorkerHost = { workers: undefined, reload: () => undefined, saved: () => Promise.resolve(), onVisible: () => () => undefined };
    expect(() => startWorkerUpdates(host, () => undefined)()).not.toThrow();
  });

  it("cancels the registration, the listeners and the timers when stopped", async () => {
    start();
    await registered();
    expect(workers.count("controllerchange")).toBe(1);
    expect(workers.registration.count("updatefound")).toBe(1);
    stop();
    expect(workers.count("controllerchange")).toBe(0);
    expect(workers.registration.count("updatefound")).toBe(0);
    expect(visible).toBeNull();
    workers.registration.updates = 0;
    await vi.advanceTimersByTimeAsync(UPDATE_EVERY_MS * 2);
    expect(workers.registration.updates).toBe(0);
  });

  it("says when the registration fails and goes on", async () => {
    const warn = vi.fn();
    workers.register = async () => {
      throw new Error("no https");
    };
    stop = startWorkerUpdates({ workers, reload: () => undefined, saved: () => Promise.resolve(), onVisible: () => () => undefined }, warn);
    await registered();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("no https"));
  });
});

describe("a newer worker", () => {
  it("is offered once it has installed behind a controlling worker, and not before", async () => {
    workers.controller = {};
    start();
    await registered();
    const worker = new FakeWorker();
    workers.registration.installing = worker;
    workers.registration.emit("updatefound");
    expect(workerUpdates.getState().waiting).toBe(false);
    worker.become("installed");
    expect(workerUpdates.getState().waiting).toBe(true);
  });

  it("is offered when it was already waiting at registration", async () => {
    workers.controller = {};
    workers.registration.waiting = Object.assign(new FakeWorker(), { state: "installed" });
    start();
    await registered();
    expect(workerUpdates.getState().waiting).toBe(true);
  });

  it("is not offered for a first install, which has no controller and takes over by itself", async () => {
    start();
    await registered();
    const worker = new FakeWorker();
    workers.registration.installing = worker;
    workers.registration.emit("updatefound");
    worker.become("installed");
    expect(workerUpdates.getState().waiting).toBe(false);
  });

  it("is told to take over by Reload and nothing else does", async () => {
    workers.controller = {};
    start();
    await registered();
    const worker = new FakeWorker();
    workers.registration.installing = worker;
    workers.registration.emit("updatefound");
    worker.become("installed");
    expect(worker.messages).toEqual([]);
    applyWorkerUpdate();
    expect(worker.messages).toEqual([{ type: SKIP_WAITING_MESSAGE }]);
  });

  it("is asked for when the page comes to the front and every hour", async () => {
    start();
    await registered();
    visible?.();
    expect(workers.registration.updates).toBe(1);
    await vi.advanceTimersByTimeAsync(UPDATE_EVERY_MS);
    expect(workers.registration.updates).toBe(2);
  });

  it("can be closed for this run", () => {
    closeWorkerOffer();
    expect(workerUpdates.getState().closed).toBe(true);
  });
});

describe("a changed controller", () => {
  it("reloads a page that had a controller at once", async () => {
    workers.controller = {};
    start();
    await registered();
    workers.emit("controllerchange");
    workers.emit("controllerchange");
    await settled();
    expect(reloads).toBe(1);
  });

  it("does not reload for the first worker claiming a page that had none", async () => {
    start();
    await registered();
    workers.emit("controllerchange");
    expect(reloads).toBe(0);
  });

  it("reloads after the player pressed Reload, whatever the page had", async () => {
    start();
    await registered();
    applyWorkerUpdate();
    workers.emit("controllerchange");
    await settled();
    expect(reloads).toBe(1);
  });

  it("waits for the game on screen to go, then reloads", async () => {
    workers.controller = {};
    start();
    await registered();
    setGameOnScreen(true);
    workers.emit("controllerchange");
    expect(reloads).toBe(0);
    setGameOnScreen(true);
    expect(reloads).toBe(0);
    setGameOnScreen(false);
    await settled();
    expect(reloads).toBe(1);
  });

  it("reloads at once when the player's tap asked for it, even with a game on screen", async () => {
    workers.controller = {};
    start();
    await registered();
    setGameOnScreen(true);
    applyWorkerUpdate();
    workers.emit("controllerchange");
    await settled();
    expect(reloads).toBe(1);
  });

  it("asks the browser for a newer worker on request, and says so when no worker is registered", async () => {
    expect(await askWorkerNow()).toBe(false);
    start();
    await registered();
    expect(await askWorkerNow()).toBe(true);
    expect(workers.registration.updates).toBe(1);
    stop?.();
    expect(await askWorkerNow()).toBe(false);
  });

  it("waits for the saves' copy to reach storage before it reloads", async () => {
    workers.controller = {};
    let done: () => void = () => undefined;
    saved = () => new Promise<void>((resolve) => (done = resolve));
    start();
    await registered();
    workers.emit("controllerchange");
    await settled();
    expect(reloads).toBe(0);
    done();
    await settled();
    expect(reloads).toBe(1);
  });

  it("reloads after SAVE_WAIT_MS when the copy never finishes, and when it fails", async () => {
    workers.controller = {};
    saved = () => new Promise<void>(() => undefined);
    start();
    await registered();
    workers.emit("controllerchange");
    await vi.advanceTimersByTimeAsync(SAVE_WAIT_MS - 1);
    expect(reloads).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(reloads).toBe(1);
    stop();
    reloads = 0;
    workers = new FakeContainer();
    workers.controller = {};
    saved = () => Promise.reject(new Error("disk full"));
    start();
    await registered();
    workers.emit("controllerchange");
    await settled();
    expect(reloads).toBe(1);
  });

  it("does not reload when the game goes with no change pending", async () => {
    workers.controller = {};
    start();
    await registered();
    setGameOnScreen(true);
    setGameOnScreen(false);
    expect(reloads).toBe(0);
  });
});
