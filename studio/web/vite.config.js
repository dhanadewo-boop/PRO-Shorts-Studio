import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: __dirname,
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4321',
        changeOrigin: true,
      },
      '/fonts': {
        target: 'http://127.0.0.1:4321',
        changeOrigin: true,
      },
      '/scene-preview': {
        target: 'http://127.0.0.1:4321',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'vendor-react';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('wavesurfer.js')) return 'vendor-wavesurfer';
            return 'vendor-misc';
          }
          if (
            id.includes('AnalyticsPanel') ||
            id.includes('ReelScreeningRoom') ||
            id.includes('PublishPackPanel') ||
            id.includes('StockPickerModal')
          ) {
            return 'studio-modals';
          }
        },
      },
    },
  },
});

