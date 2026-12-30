import { defineConfig, type Plugin } from "vite";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";

function preloadLatinFontsPlugin(): Plugin {
  return {
    name: "preload-latin-fonts",
    transformIndexHtml(html, ctx) {
      if (!ctx.bundle) return html;
      const tags = Object.keys(ctx.bundle)
        .filter((name) => name.endsWith(".woff2") && name.includes("-latin-") && !name.includes("-latin-ext-"))
        .sort()
        .map((fileName) => ({
          tag: "link",
          attrs: {
            rel: "preload",
            as: "font",
            type: "font/woff2",
            href: `/${fileName}`,
            crossorigin: "",
          },
          injectTo: "head-prepend" as const,
        }));
      return tags;
    },
  };
}

export default defineConfig({
  plugins: [tailwindcss(), solid(), preloadLatinFontsPlugin()],
  optimizeDeps: {
    exclude: ["@hci-nerdz/cult-ui-solid"],
  },
  build: {
    target: "esnext",
  },
});
