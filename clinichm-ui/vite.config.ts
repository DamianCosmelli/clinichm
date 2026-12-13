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
