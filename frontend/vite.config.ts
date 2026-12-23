import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// Target backend Axum dapat dioverride lewat env VITE_API_TARGET (mis. port 3010 saat testing).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_API_TARGET || 'http://127.0.0.1:3000';

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
        },
        '/images': {
          target,
          changeOrigin: true,
        },
      },
    },
  };
});
