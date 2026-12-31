import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import vercel from './vercel.json';

/** Writes sw.js with the list of files the app needs to start offline. */
const offline = (): Plugin => ({
  name: 'offline', apply: 'build', enforce: 'post',
  generateBundle(_, bundle) {
    const onDemand = /heic|aac-encoder|sample|onnx|ort-|cutter|-(cyrillic|greek|vietnamese|latin-ext|extra)/i;
    const files = ['/', ...[...Object.keys(bundle), ...readdirSync('public')].filter((f) => f !== 'index.html' && !onDemand.test(f)).map((f) => `/${f}`)];
    const hash = createHash('sha256').update(JSON.stringify(files)); for (const f of readdirSync('public')) hash.update(readFileSync(`public/${f}`));
    hash.update(readFileSync('index.html'));
    const source = readFileSync('src/sw.js', 'utf8').replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', hash.digest('hex').slice(0, 12));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source });
  },
});

export default defineConfig({
  plugins: [react(), offline()],
  optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-dev-runtime', 'heic-to/csp', 'fflate', 'idb-keyval', 'mediabunny', '@mediabunny/aac-encoder', 'onnxruntime-web/wasm'] },
  worker: { format: 'es' }, build: { target: 'es2022' },
  // the local preview sends the live site's headers, so the tests notice when the policy blocks something
  preview: { headers: Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value])) },
});
