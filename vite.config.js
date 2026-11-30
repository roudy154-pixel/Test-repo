import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Výsledek buildu (dist/index.html) je jediný soubor bez externích závislostí,
// takže hra běží offline i po otevření dvojklikem (file://).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile()],
  build: { target: 'es2020', chunkSizeWarningLimit: 2000 },
})
