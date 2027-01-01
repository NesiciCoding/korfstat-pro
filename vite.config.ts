/// <reference types="vitest" />
import path from 'path';
import { loadEnv } from 'vite';
import { defineConfig, configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';

import { VitePWA } from 'vite-plugin-pwa';
import { visualizer } from 'rollup-plugin-visualizer';

import { watchSyncPlugin } from './config/vite-plugins/watch-sync';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  
  // Mixed Vite/Vitest plugin types come from different bundled Vite versions.
  const plugins: any[] = [
    react(),
    visualizer({
      filename: './dist/stats.html',
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
      manifest: {
        name: 'KorfStat Pro',
        short_name: 'KorfStat',
        description: 'Professional Korfball Statistics Tracker',
        theme_color: '#4f46e5',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ];

  if (command === 'serve') {
    plugins.push(watchSyncPlugin);
  }

  return {
    base: './',
    server: {
      port: 3000,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: 'http://localhost:3002',
          changeOrigin: true,
        },
        '/socket.io': {
            target: 'http://localhost:3002',
            ws: true,
        },
      },
    },
    plugins,
    build: {
      rollupOptions: {
        output: {
          // Vite 8 (Rolldown) requires manualChunks as a function.
          manualChunks(id: string) {
            const path = id.replace(/\\/g, '/');
            if (!path.includes('/node_modules/')) return;
            if (path.includes('/node_modules/react/') || path.includes('/node_modules/react-dom/')) return 'vendor-react';
            if (path.includes('/node_modules/socket.io-client/')) return 'vendor-socket';
            if (path.includes('/node_modules/recharts/')) return 'vendor-charts';
            if (path.includes('/node_modules/jspdf/')) return 'vendor-pdf';
            if (path.includes('/node_modules/xlsx/')) return 'vendor-excel';
            if (path.includes('/node_modules/lucide-react/')) return 'vendor-ui';
          }
        }
      },
      chunkSizeWarningLimit: 1000,
      minify: 'terser',
      terserOptions: {
        compress: {
          drop_console: mode === 'production',
        }
      }
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './test/setup.ts',
      exclude: [...configDefaults.exclude, 'tests/**'],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'json', 'html', 'lcov'],
        exclude: [
          ...configDefaults.coverage.exclude || [],
          'test/',
          'tests/**',
          '**/*.test.ts',
          '**/*.test.tsx',
          '**/types.ts',
          'vite.config.ts',
          'server/index.js',
        ],
        // Floors set just below the current coverage (Dec 2026) so the pipeline
        // fails on regressions instead of silently ignoring old top-level keys.
        thresholds: {
          statements: 64,
          branches: 54,
          functions: 59,
          lines: 66,
        },
      },
    },
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
