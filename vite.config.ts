import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          data: ['dexie', 'dexie-react-hooks', 'date-fns', 'papaparse'],
          editor: ['@tiptap/react', '@tiptap/starter-kit', '@tiptap/extension-link', '@tiptap/extension-placeholder'],
          charts: ['recharts'],
          dnd: ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities'],
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'covers/*.svg', 'icons/*.png'],
      manifest: {
        name: "Simran's Life",
        short_name: "Simran's Life",
        description: 'Cozy local-first life dashboard: tasks, habits, books, goals, budget and job hunt.',
        theme_color: '#191919',
        background_color: '#191919',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/teddy-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/teddy-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/teddy-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,gif,ico,woff2}'],
        // Notion book covers are only fetched once, during CSV import
        globIgnores: ['books/**'],
        navigateFallback: '/index.html',
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
