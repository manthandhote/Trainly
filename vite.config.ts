import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
	base: '/Trainly/',
  plugins: [react(), tailwindcss()],
	server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})
