import { render } from "@solidjs/web";
import "@dev-centr/graphwiki/styles.css";
import App from "./App.tsx";

const demoUrl =
  import.meta.env.VITE_DEMO_URL ||
  (typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
    ? "http://localhost:4351"
    : "https://demo.graphwiki.dev");

// WebMCP Band A registration (feature-detected)
if (typeof document !== "undefined" && (document as any).modelContext?.registerTool) {
  try {
    (document as any).modelContext.registerTool({
      name: "get_graphwiki_links",
      description: "Get key links for GraphWiki product site, live Demo Wiki, and GitHub repository.",
      inputSchema: { type: "object", properties: {} },
      execute: () => ({
        repo: "https://github.com/dev-centr/graphwiki",
        demoWiki: demoUrl,
        demoAdmin: `${demoUrl}/admin?tab=appearance`,
      }),
    });
  } catch {
    // ignore duplicate registration
  }
}

const root = document.getElementById("root");
if (root) {
  render(() => <App demoUrl={demoUrl} />, root);
}
