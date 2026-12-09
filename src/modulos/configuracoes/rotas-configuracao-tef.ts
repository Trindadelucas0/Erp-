import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { clientePrisma as db } from '../../compartilhado/banco-dados/cliente-prisma.js'
import { ErroDaAplicacao } from '../../compartilhado/erros/ErroDaAplicacao.js'
import { middlewareDeAutenticacao } from '../../infraestrutura/autenticacao/middleware-de-autenticacao.js'
import { middlewareDeAutorizacao } from '../../infraestrutura/autenticacao/middleware-de-autorizacao.js'
import { middlewareEmpresaAtiva } from '../../infraestrutura/autenticacao/middleware-empresa-ativa.js'
const schema = z.object({ ativo: z.boolean(), enderecoLocal: z.string().url().refine(v => /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/i.test(v), 'Use somente o serviço TEF local.'), permitirContingencia: z.boolean() }).strict()
function empresa(req: FastifyRequest) { if (!req.empresaAtivaId) throw new ErroDaAplicacao('Empresa ativa obrigatória', 400); return req.empresaAtivaId }
export async function rotasConfiguracaoTef(app: FastifyInstance) {
  const auth = [middlewareDeAutenticacao, middlewareEmpresaAtiva]
  app.get('/', { preHandler: [...auth, middlewareDeAutorizacao('configuracoes:view')] }, async req => ({ tef: await db.configuracaoTef.findUnique({ where: { companyId: empresa(req) } }) ?? { ativo: false, enderecoLocal: 'http://127.0.0.1:9090', permitirContingencia: false } }))
  app.put('/', { preHandler: [...auth, middlewareDeAutorizacao('configuracoes:edit')], bodyLimit: 1024 }, async req => ({ tef: await db.configuracaoTef.upsert({ where: { companyId: empresa(req) }, create: { companyId: empresa(req), ...schema.parse(req.body) }, update: schema.parse(req.body) }) }))
}
