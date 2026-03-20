import { build } from "esbuild";

await build({
  entryPoints: ["injector/src/index.ts"],
  bundle: true,
  minify: true,
  outfile: "public/checkout.js",
  target: ["es2017"],
});
