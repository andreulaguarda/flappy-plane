import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  // GitHub Pages sirve bajo /flappy-plane/; la app Android (Capacitor)
  // carga los assets desde dentro del paquete, con rutas relativas.
  base: mode === 'android' ? './' : mode === 'production' ? '/flappy-plane/' : '/',
  build: {
    outDir: mode === 'android' ? 'dist-android' : 'dist',
    target: 'es2020'
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js']
  }
}));
