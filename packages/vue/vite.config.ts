import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Library build: one ES module and one stylesheet. Vue and the core stay
// external; the core's stylesheet is bundled into this package's.
export default defineConfig({
  plugins: [vue()],
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: () => 'liquid-glass-vue.js', cssFileName: 'liquid-glass-vue' },
    rollupOptions: { external: ['vue', '@bitoflab/liquid-glass-core'] },
    emptyOutDir: true,
  },
})
