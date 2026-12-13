import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],
  // El bundle de producción no incluye ninguna llamada a `console`, ni la propia ni la de las
  // dependencias (React y React Router registran avisos de desarrollo). El diagnóstico del código
  // de la aplicación pasa por `src/utils/logger.ts`, que además borra su rama al compilar.
  // Se limita a `build`: en las pruebas (`command === 'serve'`) el `drop` borraría también las
  // llamadas que algunas pruebas espían.
  esbuild: command === 'build' ? { drop: ['console'] } : {},
  build: {
    rollupOptions: {
      output: {
        // Agrupa dependencias por área: el paquete de gráficos solo se descarga al entrar a
        // reportes, y React queda en un chunk propio que el navegador cachea entre despliegues.
        manualChunks(id) {
          if (!id.includes('node_modules')) {
            return undefined;
          }
          if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
            return 'vendor-react';
          }
          if (id.includes('react-router')) {
            return 'vendor-router';
          }
          if (
            id.includes('apexcharts') ||
            id.includes('recharts') ||
            id.includes('chart.js') ||
            id.includes('react-chartjs-2')
          ) {
            return 'vendor-charts';
          }
          if (
            id.includes('react-big-calendar') ||
            id.includes('@restart') ||
            id.includes('react-overlays') ||
            id.includes('date-fns') ||
            id.includes('react-date-range')
          ) {
            return 'vendor-calendar';
          }
          if (
            id.includes('react-hook-form') ||
            id.includes('@hookform') ||
            id.includes('zod')
          ) {
            return 'vendor-forms';
          }
          return 'vendor';
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://localhost:5121',
        changeOrigin: true
      }
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: false,
    env: {
      VITE_API_BASE_URL: '/',
    },
  },
}))
