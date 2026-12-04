import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

const raiz = process.cwd()
const diretorios = ['frontend', 'src', 'prisma']
const extensoesCodigo = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])
const nomesProibidos = new Set(['db.json', 'seed.json'])
const caminhosProibidos = [
  path.normalize('frontend/app/api/[...rota]/route.ts'),
  path.normalize('frontend/app/api/[...rota]/route.js'),
]
const padroesProibidos = [
  { regex: /banco-json/i, motivo: 'módulo de persistência JSON' },
  { regex: /(?:dados[\\/])?db\.json/i, motivo: 'arquivo db.json usado como banco' },
  { regex: /seed\.json/i, motivo: 'arquivo seed.json usado como banco' },
]

const ignorar = new Set(['node_modules', '.next', 'dist', 'coverage'])
const falhas = []

async function percorrer(diretorio) {
  const entradas = await readdir(diretorio, { withFileTypes: true })
  for (const entrada of entradas) {
    if (ignorar.has(entrada.name)) continue
    const absoluto = path.join(diretorio, entrada.name)
    const relativo = path.normalize(path.relative(raiz, absoluto))
    if (entrada.isDirectory()) {
      await percorrer(absoluto)
      continue
    }

    if (nomesProibidos.has(entrada.name.toLowerCase())) {
      falhas.push(`${relativo}: arquivo de banco JSON proibido`)
    }
    if (caminhosProibidos.includes(relativo)) {
      falhas.push(`${relativo}: API catch-all da origem proibida`)
    }
    if (!extensoesCodigo.has(path.extname(entrada.name).toLowerCase())) continue

    const conteudo = await readFile(absoluto, 'utf8')
    for (const padrao of padroesProibidos) {
      if (padrao.regex.test(conteudo)) {
        falhas.push(`${relativo}: referência a ${padrao.motivo}`)
      }
    }
  }
}

for (const diretorio of diretorios) {
  await percorrer(path.join(raiz, diretorio))
}

if (falhas.length > 0) {
  console.error('[sem-banco-json] Persistência incompatível com a arquitetura da main2:')
  for (const falha of falhas) console.error(`- ${falha}`)
  process.exit(1)
}

console.log('[sem-banco-json] OK: código operacional usa Fastify e PostgreSQL.')
