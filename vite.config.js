import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { CONFIG } from './src/config.js';

// Manifest + <title> + theme-color are generated from src/config.js so branding lives in one place.
const manifest = () =>
  JSON.stringify({
    name: CONFIG.appName,
    short_name: CONFIG.appName,
    description: CONFIG.tagline,
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: CONFIG.theme.darkBg,
    theme_color: CONFIG.theme.darkBg,
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
  });

const brand = () => ({
  name: 'cr-brand',
  transformIndexHtml: (html) =>
    html
      .replaceAll('__APP_NAME__', CONFIG.appName)
      .replaceAll('__THEME__', CONFIG.theme.darkBg)
      .replaceAll('__LIGHT_BG__', CONFIG.theme.lightBg)
      .replaceAll('__ACCENT__', CONFIG.theme.accent),
  configureServer(server) {
    server.middlewares.use('/manifest.webmanifest', (_, res) => {
      res.setHeader('Content-Type', 'application/manifest+json');
      res.end(manifest());
    });
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest() });
  },
});

export default defineConfig({ plugins: [react(), brand()] });
