import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./src", import.meta.url)),
        },
    },
    server: {
        proxy: {
            // Django сверяет Origin с Host при проверке CSRF.
            "/api": { target: process.env.MAZE_API_TARGET || "http://127.0.0.1:8000", changeOrigin: false },
        },
    },
});
