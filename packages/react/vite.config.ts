import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Library build: one ES module and one stylesheet. React and the core stay
// external; the core's stylesheet is bundled into this package's.
export default defineConfig({
  plugins: [react()],
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: () => 'liquid-glass-react.js', cssFileName: 'liquid-glass-react' },
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', '@bitoflab/liquid-glass-core'] },
    emptyOutDir: true,
  },
})
