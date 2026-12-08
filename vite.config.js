import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// Cada publicação tem uma versão: vai dentro do código (__VERSAO_DO_APP__) e em /versao.json (app/src/atualizar.js
// compara as duas e atualiza o app no celular).
const VERSAO = new Date().toISOString()
const versaoJson = {
  name: 'versao-json',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'versao.json', source: JSON.stringify({ versao: VERSAO }) }) },
}

export default defineConfig({
  root: 'app',
  define: { __VERSAO_DO_APP__: JSON.stringify(VERSAO) },
  plugins: [versaoJson],
  envDir: '..',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'app/index.html'),
        admin: resolve(import.meta.dirname, 'app/admin.html'),
      },
    },
  },
})
