/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { copyFileSync, mkdirSync } from 'node:fs';

/**
 * Texterkennung für Rezeptfotos (Tesseract, läuft komplett auf dem Gerät): Worker, Kern und deutsche Sprachdaten
 * werden nach dist/ocr kopiert und erst beim ersten Gebrauch geladen (nicht vorab im Offline-Cache).
 */
const OCR_FILES: [string, string][] = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  // Der Worker wählt je nach Gerät eine Variante; die .wasm.js-Dateien enthalten den Kern komplett.
  ...['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js']
    .map((f) => [`node_modules/tesseract.js-core/${f}`, f] as [string, string]),
  ['node_modules/@tesseract.js-data/deu/4.0.0/deu.traineddata.gz', 'deu.traineddata.gz'],
];
const ocrAssets = () => ({
  name: 'ocr-assets',
  apply: 'build' as const,
  writeBundle(opts: { dir?: string }) {
    const out = `${opts.dir ?? 'dist'}/ocr`;
    mkdirSync(out, { recursive: true });
    for (const [from, to] of OCR_FILES) copyFileSync(from, `${out}/${to}`);
  },
});

export default defineConfig({
  base: './',
  plugins: [
    react(),
    ocrAssets(),
    VitePWA({
      registerType: 'autoUpdate',
      // Push-Erinnerungen: eigener Handler, wird in den generierten Service Worker geladen.
      workbox: {
        importScripts: ['push-sw.js'],
        globIgnores: ['ocr/**'],
        // Texterkennung: beim ersten Gebrauch laden und dann offline aus dem Cache.
        runtimeCaching: [{ urlPattern: /\/ocr\//, handler: 'CacheFirst', options: { cacheName: 'ocr', expiration: { maxEntries: 12 } } }],
      },
      includeAssets: ['push-sw.js', 'icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'ELEVENX',
        short_name: 'ELEVENX',
        lang: 'de',
        start_url: './',
        display: 'standalone',
        background_color: '#0b0d10',
        theme_color: '#0b0d10',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
