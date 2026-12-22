import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    proxy: {
      // Same-origin document proxy so files never expose the backend host.
      "/api/file": {
        target: "https://eqhfaefiulyhahcvgtck.supabase.co",
        changeOrigin: true,
        secure: true,
        rewrite: (p: string) => p.replace(/^\/api\/file/, "/functions/v1/telegram-file"),
      },
    },
  },
  build: { sourcemap: false },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
