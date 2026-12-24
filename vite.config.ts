import { defineConfig } from "vite";
import { devtools } from "@tanstack/devtools-vite";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import neon from "./neon-vite-plugin.ts";

const config = defineConfig({
  envPrefix: ["VITE_", "NEON_REALTIME_URL"],
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    neon,
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
});

export default config;
