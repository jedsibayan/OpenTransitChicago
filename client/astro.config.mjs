// @ts-check
import { defineConfig } from 'astro/config';

import solidJs from '@astrojs/solid-js';

import netlify from '@astrojs/netlify';

import lucidePreprocess from 'vite-plugin-lucide-preprocess'

// https://astro.build/config
export default defineConfig({
    output: 'server',
    integrations: [solidJs()],

    // https://maplibre.org/maplibre-gl-js/docs/#__tabbed_1_1
    // ssr: {noExternal: ['maplibre-gl']}
    server: {
        port: 5173
    },

    adapter: netlify({
        excludeFiles: ['./src/pages/map.astro'],
        // The site has no edge functions, so don't start Netlify's local
        // edge server in dev (it fails to connect and logs an unhandled rejection).
        devFeatures: { images: true, environmentVariables: false, edgeFunctions: false }
    }),

    vite: {
        optimizeDeps: {
            include: ['sanitize-html']
        },
        plugins: [
            // For some reason, lucide loads extremely slow without preprocessing it
            lucidePreprocess()
        ]
    }
});