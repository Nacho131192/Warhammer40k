import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  // Evita que Vite recargue la página la primera vez que se pide el módulo 3D.
  optimizeDeps: { include: ['three', 'three/examples/jsm/postprocessing/EffectComposer.js', 'three/examples/jsm/postprocessing/OutputPass.js', 'three/examples/jsm/postprocessing/RenderPass.js', 'three/examples/jsm/postprocessing/ShaderPass.js', 'three/examples/jsm/postprocessing/Pass.js', 'three/examples/jsm/postprocessing/UnrealBloomPass.js', 'three/examples/jsm/utils/BufferGeometryUtils.js'] },
  build: { chunkSizeWarningLimit: 800 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 120_000, hookTimeout: 60_000 },
})
