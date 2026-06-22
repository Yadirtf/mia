import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { existsSync } from 'fs';

// Buscar .env: primero local, luego raíz del monorepo
const localEnvExists = existsSync(path.resolve(__dirname, '.env'));
const envDir = localEnvExists ? __dirname : path.resolve(__dirname, '../../');

export default defineConfig({
  envDir,
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:3001',
        changeOrigin: true,
      },
      '/webhook': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
