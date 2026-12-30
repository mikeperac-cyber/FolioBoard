import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { multiplayerVitePlugin } from './vite-multiplayer-plugin';

export default defineConfig({
  clearScreen: false,
  plugins: [react(), tailwindcss(), multiplayerVitePlugin()],
  server: {
    host: process.env.HOST || '127.0.0.1',
    port: 5173,
    strictPort: false,
    watch: {
      ignored: ['**/src-tauri/**', '**/.superpowers/**', '**/.worktrees/**'],
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/framer-motion')) {
            return 'vendor-motion';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          if (
            id.includes('templateCatalogPart1') ||
            id.includes('templateCatalogPart2') ||
            id.includes('templateBuilders')
          ) {
            return 'templates-catalog';
          }
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
