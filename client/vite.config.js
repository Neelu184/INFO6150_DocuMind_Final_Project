import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the React app proxies /api and /docs to the Express server, so cookies stay same-origin.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:5000', '/docs': 'http://localhost:5000', '/docs.json': 'http://localhost:5000' } },
});
