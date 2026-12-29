import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [react()], optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-dev-runtime', 'heic-to/csp', 'fflate', 'idb-keyval'] }, build: { target: 'es2022' } });
