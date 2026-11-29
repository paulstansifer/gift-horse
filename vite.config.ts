import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { bundleBackend } from './backend/build-backend.mjs';

// GitHub Pages serves the app at /<repo-name>/. Override with BASE=/ for other hosts.
const base = process.env.BASE ?? '/gift-horse/';

function backendCodePlugin(): Plugin {
  return {
    name: 'gift-horse-backend-code',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0];
        if (url === `${base}Code.gs` || url === '/Code.gs') {
          try {
            const code = await bundleBackend();
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end(code);
          } catch (err) {
            next(err);
          }
          return;
        }
        next();
      });
    },
    async generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'Code.gs',
        source: await bundleBackend(),
      });
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    backendCodePlugin(),
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg'],
      manifest: {
        name: 'Gift Horse',
        short_name: 'Gift Horse',
        description: 'Family gift planning',
        theme_color: '#b3261e',
        background_color: '#fffaf5',
        display: 'standalone',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell only; data always comes from the network.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/Code\.gs$/],
      },
    }),
  ],
});
