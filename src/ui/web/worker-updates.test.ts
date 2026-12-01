import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SKIP_WAITING_MESSAGE } from "./offline-cache";
import {
  applyWorkerUpdate,
  closeWorkerOffer,
  REGISTER_DELAY_MS,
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

let container: FakeContainer;
let reloads: number;
let visible: (() => void) | null;
let stop: () => void;

function start(): void {
  const host: WorkerHost = {
    container,
    reload: () => {
      reloads += 1;
    },
    onVisible: (listener) => {
      visible = listener;
      return () => {
        visible = null;
      };
    },
  };
  stop = startWorkerUpdates(host, () => undefined);
}

async function registered(): Promise<void> {
  await vi.advanceTimersByTimeAsync(REGISTER_DELAY_MS);
}

beforeEach(() => {
  vi.useFakeTimers();
  resetWorkerUpdates();
  container = new FakeContainer();
  reloads = 0;
  visible = null;
});

afterEach(() => {
  stop?.();
  vi.useRealTimers();
});

describe("registering the worker", () => {
  it("registers after the first paint's delay, at the root, with the script always asked for", async () => {
    start();
    expect(container.registered).toEqual([]);
    await registered();
    expect(container.registered).toEqual([{ url: "/sw.js", options: { scope: "/", updateViaCache: "none" } }]);
  });

  it("does nothing in a browser without service workers", () => {
    const host: WorkerHost = { container: undefined, reload: () => undefined, onVisible: () => () => undefined };
    expect(() => startWorkerUpdates(host, () => undefined)()).not.toThrow();
  });

  it("cancels the registration, the listeners and the timers when stopped", async () => {
    start();
    await registered();
    expect(container.count("controllerchange")).toBe(1);
    expect(container.registration.count("updatefound")).toBe(1);
    stop();
    expect(container.count("controllerchange")).toBe(0);
    expect(container.registration.count("updatefound")).toBe(0);
    expect(visible).toBeNull();
    container.registration.updates = 0;
    await vi.advanceTimersByTimeAsync(UPDATE_EVERY_MS * 2);
    expect(container.registration.updates).toBe(0);
  });

  it("says when the registration fails and goes on", async () => {
    const warn = vi.fn();
    container.register = async () => {
      throw new Error("no https");
    };
    stop = startWorkerUpdates({ container, reload: () => undefined, onVisible: () => () => undefined }, warn);
    await registered();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("no https"));
  });
});

describe("a newer worker", () => {
  it("is offered once it has installed behind a controlling worker, and not before", async () => {
    container.controller = {};
    start();
    await registered();
    const worker = new FakeWorker();
    container.registration.installing = worker;
    container.registration.emit("updatefound");
    expect(workerUpdates.getState().waiting).toBe(false);
    worker.become("installed");
    expect(workerUpdates.getState().waiting).toBe(true);
  });

  it("is offered when it was already waiting at registration", async () => {
    container.controller = {};
    container.registration.waiting = Object.assign(new FakeWorker(), { state: "installed" });
    start();
    await registered();
    expect(workerUpdates.getState().waiting).toBe(true);
  });

  it("is not offered for a first install, which has no controller and takes over by itself", async () => {
    start();
    await registered();
    const worker = new FakeWorker();
    container.registration.installing = worker;
    container.registration.emit("updatefound");
    worker.become("installed");
    expect(workerUpdates.getState().waiting).toBe(false);
  });

  it("is told to take over by Reload and nothing else does", async () => {
    container.controller = {};
    start();
    await registered();
    const worker = new FakeWorker();
    container.registration.installing = worker;
    container.registration.emit("updatefound");
    worker.become("installed");
    expect(worker.messages).toEqual([]);
    applyWorkerUpdate();
    expect(worker.messages).toEqual([{ type: SKIP_WAITING_MESSAGE }]);
  });

  it("is asked for when the page comes to the front and every hour", async () => {
    start();
    await registered();
    visible?.();
    expect(container.registration.updates).toBe(1);
    await vi.advanceTimersByTimeAsync(UPDATE_EVERY_MS);
    expect(container.registration.updates).toBe(2);
  });

  it("can be closed for this run", () => {
    closeWorkerOffer();
    expect(workerUpdates.getState().closed).toBe(true);
  });
});

describe("a changed controller", () => {
  it("reloads a page that had a controller at once", async () => {
    container.controller = {};
    start();
    await registered();
    container.emit("controllerchange");
    container.emit("controllerchange");
    expect(reloads).toBe(1);
  });

  it("does not reload for the first worker claiming a page that had none", async () => {
    start();
    await registered();
    container.emit("controllerchange");
    expect(reloads).toBe(0);
  });

  it("reloads after the player pressed Reload, whatever the page had", async () => {
    start();
    await registered();
    applyWorkerUpdate();
    container.emit("controllerchange");
    expect(reloads).toBe(1);
  });

  it("waits for the game on screen to go, then reloads", async () => {
    container.controller = {};
    start();
    await registered();
    setGameOnScreen(true);
    container.emit("controllerchange");
    expect(reloads).toBe(0);
    setGameOnScreen(true);
    expect(reloads).toBe(0);
    setGameOnScreen(false);
    expect(reloads).toBe(1);
  });

  it("does not reload when the game goes with no change pending", async () => {
    container.controller = {};
    start();
    await registered();
    setGameOnScreen(true);
    setGameOnScreen(false);
    expect(reloads).toBe(0);
  });
});
