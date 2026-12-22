import { build } from "esbuild";

await build({
  entryPoints: ["index.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node24",
  external: ["sharp"],
  outfile: "dist/index.js",
  footer: {
    js: "module.exports = module.exports.default;",
  },
});
