import { defineConfig } from 'vite';
export default defineConfig({ build: { target: 'es2020', chunkSizeWarningLimit: 2000 }, test: { include: ['tests/**/*.test.ts'] } } as any);
