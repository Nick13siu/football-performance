/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

/** Versionsnummer = kurzer Commit-Hash; version.json liegt außerhalb des Offline-Caches und verrät neue Versionen. */
const APP_VERSION = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'dev'; } })();
const BUILT_AT = new Date().toISOString();
const versionFile = () => ({
  name: 'version-file',
  apply: 'build' as const,
  writeBundle(opts: { dir?: string }) { writeFileSync(`${opts.dir ?? 'dist'}/version.json`, JSON.stringify({ version: APP_VERSION, builtAt: BUILT_AT })); },
});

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
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION), __BUILT_AT__: JSON.stringify(BUILT_AT) },
  plugins: [
    react(),
    ocrAssets(),
    versionFile(),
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
