import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// `npm run dev` proxies /api to the Python server; `npm run build` writes into backend/static,
// which FastAPI serves, so the whole app runs from one Python command.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
  build: { outDir: "../backend/static", emptyOutDir: true },
});
