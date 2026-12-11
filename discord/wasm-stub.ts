// Stands for resvg's compiled module in the tests that import the Worker but draw nothing (vitest.config.mts aliases `@resvg/resvg-wasm/index_bg.wasm` here): Node cannot load a `.wasm` file as the Worker's bundler does.
export default {} as WebAssembly.Module;
