import { defineConfig } from 'vite'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  define: process.env.CFLOW_API_URL && !process.env.VITE_CFLOW_API_URL ? {
    'import.meta.env.VITE_CFLOW_API_URL': JSON.stringify(new URL(process.env.CFLOW_API_URL).origin),
  } : {},
  plugins: [
    react(),
    tailwindcss(),
  ],
})
