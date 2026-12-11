import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Port doluysa sessizce 5174, 5175... portuna kaymak yerine hata ver
    strictPort: true,
  },
})
