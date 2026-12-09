import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { numeroDaVersao } from './app/src/versao.js'

const NO_AR = 'https://pat-app.pages.dev/versao.json'

// O /versao.json que está no ar (para continuar a numeração do dia); null se não deu para ler.
async function versaoNoAr() {
  try {
    const r = await fetch(`${NO_AR}?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}

// Cada publicação tem uma versão: a hora (__VERSAO_DO_APP__, o app compara com /versao.json e se atualiza no celular)
// e o número do pé das telas (__NUMERO_DA_VERSAO__, "v9.12.1"). Os dois vão no código e em /versao.json.
export default defineConfig(async ({ command }) => {
  const versao = new Date().toISOString()
  const numero = command === 'build' ? numeroDaVersao(versao, await versaoNoAr()) : null
  const versaoJson = {
    name: 'versao-json',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'versao.json', source: JSON.stringify({ versao, numero }) }) },
  }
  return {
    root: 'app',
    define: { __VERSAO_DO_APP__: JSON.stringify(versao), __NUMERO_DA_VERSAO__: JSON.stringify(numero) },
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
  }
})
