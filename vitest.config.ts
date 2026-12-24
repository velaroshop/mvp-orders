import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Same "@/..." alias as tsconfig, so tests can import app code the way the app does.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
