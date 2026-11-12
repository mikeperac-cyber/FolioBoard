import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { multiplayerVitePlugin } from './vite-multiplayer-plugin';

export default defineConfig({
  clearScreen: false,
  plugins: [react(), tailwindcss(), multiplayerVitePlugin()],
  server: {
    port: 5173,
    strictPort: false,
    watch: {
      ignored: ['**/src-tauri/**', '**/.superpowers/**', '**/.worktrees/**'],
    },
  },
  build: {
    chunkSizeWarningLimit: 800,
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
