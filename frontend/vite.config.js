import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tradeWave } from "./tradewave.server.js";

// https://vite.dev/config/
export default defineConfig({
    // tradeWave() holds the Trade Wave secret key and exposes
  // /api/tradewave/* to the app. It is the dev-time stand-in for this
  // store's server: the key must never reach the browser bundle.
  plugins: [react(), tailwindcss(), tradeWave()],
});
