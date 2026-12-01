import { defineConfig } from 'vite';
import wasm from 'vite-plugin-wasm';
import topLevelAwait from 'vite-plugin-top-level-await';

export default defineConfig({
  plugins: [wasm(), topLevelAwait()],
  optimizeDeps: {
    exclude: ['@dimforge/rapier2d']
  },
  server: {
    allowedHosts: ['voice-professor-comprised.ngrok-free.dev', '.ngrok-free.dev']
  }
});
