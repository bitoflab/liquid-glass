import { defineConfig } from 'vite'

// Library build: one ES module. The build script copies the stylesheet.
export default defineConfig({
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: () => 'liquid-glass-core.js' },
    emptyOutDir: true,
  },
})
