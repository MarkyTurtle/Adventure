import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5173,
  },
  // @adventure/shared is a workspace-linked package that compiles to CommonJS. Both Vite's dev
  // server and its production (Rollup) build resolve linked packages straight from disk by
  // real path rather than through node_modules, which skips the CJS->ESM conversion each
  // normally applies only to node_modules deps — so the module loader sees no `export`
  // statements. optimizeDeps.include forces the dev-time conversion; commonjsOptions.include
  // extends the production-build conversion to match this package too (its default `include`
  // is `/node_modules/`, which the real `packages/shared/dist` path falls outside of).
  optimizeDeps: {
    include: ["@adventure/shared"],
  },
  build: {
    commonjsOptions: {
      include: [/node_modules/, /packages\/shared\/dist/],
    },
  },
});
