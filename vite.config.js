import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// BASE_PATH: caminho onde o site é publicado. No GitHub Pages é "/senhormecanico/"
// (definido no workflow); localmente fica "/".
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  server: { port: 5173, host: true },
})
