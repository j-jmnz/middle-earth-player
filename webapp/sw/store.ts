// The slice of the Cache API the worker uses, so a test stands in for it (Node has no Cache API) and the worker's types need no `webworker` library.
export type CacheLike = {
  match(request: string): Promise<Response | undefined>;
  put(request: string, response: Response): Promise<void>;
  delete(request: string): Promise<boolean>;
  keys(): Promise<readonly { url: string }[]>;
};

export type CachesLike = {
  open(name: string): Promise<CacheLike>;
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
};

/** What the worker's code needs from its surroundings. */
export type WorkerDeps = {
  caches: CachesLike;
  fetch(request: Request | string, init?: { cache?: "reload" | "default" }): Promise<Response>;
  /** The origin the worker serves, `https://ringsplayer.app`: it answers nothing from another. */
  origin: string;
};
