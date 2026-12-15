import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // GitHub Pages serves the app under /geng-bar/. The deploy workflow passes that path as VITE_BASE.
  base: process.env.VITE_BASE ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // The app registers the service worker itself (src/main.tsx), so it can reload onto a new build. The
      // default injectRegister ('auto') then adds no script of its own, and keeps the worker taking over
      // at once (skipWaiting, clientsClaim), which the reload waits for.
      manifest: {
        name: '庚 Bar',
        short_name: '庚Bar',
        description: 'Home Cocktail Bar Menu',
        theme_color: '#0f0f1a',
        background_color: '#0f0f1a',
        display: 'standalone',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // Shows the notification when a guest's drink is ready, also with the app closed.
        importScripts: ['push-handler.js'],
        // Keeps the last menu the phone loaded, so it still opens when the connection drops.
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/vhpblcsonyygiyinjbzy\.supabase\.co\/rest\/v1\//,
            handler: 'NetworkFirst',
            options: { cacheName: 'api-cache', expiration: { maxEntries: 50, maxAgeSeconds: 300 } },
          },
        ],
      },
    }),
  ],
})
