import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import { appQueryClient, attachQuerySyncListeners } from "./lib/queryClient.ts";

async function enableMocking() {
  if (import.meta.env.VITE_API_BASE_URL) {
    return;
  }
  try {
    const { worker } = await import("./mocks/browser.ts");
    await worker.start({
      onUnhandledFrame: "bypass",
      quiet: true,
    });
  } catch {
    // Allow boot even if Service Worker registration is unavailable in restricted frames.
  }
}

attachQuerySyncListeners(appQueryClient);

void enableMocking().finally(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <QueryClientProvider client={appQueryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  );
});
