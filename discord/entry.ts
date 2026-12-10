// The Worker's main (wrangler.toml): the HTTP handler for Discord and GitHub, and the RPC class the account server's `BOT` binding calls. A Worker's main exports its handlers and classes and nothing else.
export { default } from "./worker.ts";
export { FeatPoster } from "./rpc.ts";
