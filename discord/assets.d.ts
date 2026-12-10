// The files the bot's Worker imports as bytes (wrangler.toml, `rules`; the generated card-badges.generated.ts and card-assets.ts), and the compiled WebAssembly module of the renderer.
declare module "*.png" {
  const bytes: ArrayBuffer;
  export default bytes;
}
declare module "*.jpg" {
  const bytes: ArrayBuffer;
  export default bytes;
}
declare module "*.ttf" {
  const bytes: ArrayBuffer;
  export default bytes;
}
declare module "*.wasm" {
  const module: WebAssembly.Module;
  export default module;
}
