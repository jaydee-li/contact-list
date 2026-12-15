import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const isTest = mode === 'test'

  return {
    plugins: [
      vue(),
      vueDevTools(),
      ...(!isTest
        ? [
            VitePWA({
              registerType: 'prompt',
              includeAssets: ['favicon.ico', 'apple-touch-icon.png'],
              manifest: {
                name: 'Overseer Contact Manager',
                short_name: 'OCM Contacts',
                description:
                  'Private, offline-first contact manager for field overseers. Works offline and installs as a PWA.',
                start_url: '/',
                scope: '/',
                display: 'standalone',
                background_color: '#162b4c',
                theme_color: '#162b4c',
                icons: [
                  {
                    src: '/pwa-192x192.png',
                    sizes: '192x192',
                    type: 'image/png',
                  },
                  {
                    src: '/pwa-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                  },
                  {
                    src: '/pwa-512x512-maskable.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                ],
              },
              workbox: {
                globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2,json,txt}'],
                navigateFallback: '/index.html',
                cleanupOutdatedCaches: true,
                // Intentionally no runtimeCaching for OSM tiles / Nominatim (online-only, not cached).
              },
              devOptions: {
                enabled: false,
              },
            }),
          ]
        : []),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
