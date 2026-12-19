import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Genera un único index.html autocontenido (fácil de alojar en cualquier sitio)
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
})
