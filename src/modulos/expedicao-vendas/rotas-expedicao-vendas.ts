import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { ErroDaAplicacao } from '../../compartilhado/erros/ErroDaAplicacao.js'
import { middlewareDeAutenticacao } from '../../infraestrutura/autenticacao/middleware-de-autenticacao.js'
import { middlewareDeAutorizacao } from '../../infraestrutura/autenticacao/middleware-de-autorizacao.js'
import { middlewareEmpresaAtiva } from '../../infraestrutura/autenticacao/middleware-empresa-ativa.js'
import { executarExpedicao, listarExpedicao, usarCodigoRetirada } from './expedicao-vendas.js'

const parametros = z.object({
  id: z.string().uuid(),
  acao: z.enum(['agendar', 'sair', 'entregar', 'codigo-retirada', 'retirar-balcao']),
})
function empresa(req: FastifyRequest) {
  if (!req.empresaAtivaId) throw new ErroDaAplicacao('Selecione uma empresa ativa.', 400)
  return req.empresaAtivaId
}

export async function rotasExpedicaoVendas(app: FastifyInstance) {
  const auth = [middlewareDeAutenticacao, middlewareEmpresaAtiva]
  const leitura = { preHandler: [...auth, middlewareDeAutorizacao('expedicao:view')] }
  const escrita = { preHandler: [...auth, middlewareDeAutorizacao('expedicao:edit')] }
  const totem = { preHandler: [...auth, middlewareDeAutorizacao('retirada:view')] }
  app.get('/entregas', leitura, (req, reply) => {
    const query = z.object({ pagina: z.coerce.number().int().min(1).max(100_000).default(1) }).safeParse(req.query)
    if (!query.success) throw new ErroDaAplicacao('Página inválida.', 400)
    reply.header('Cache-Control', 'no-store')
    return listarExpedicao(empresa(req), query.data.pagina)
  })
  app.post('/pedidos/:id/:acao', { ...escrita, bodyLimit: 2048 }, (req, reply) => {
    const dados = parametros.safeParse(req.params)
    if (!dados.success) throw new ErroDaAplicacao('Ação de expedição não encontrada.', 404)
    reply.header('Cache-Control', 'no-store')
    return executarExpedicao(empresa(req), dados.data.id, req.idDoUsuario!, dados.data.acao, req.body)
  })
  for (const acao of ['consultar', 'confirmar'] as const) {
    app.post(`/retirada/${acao}`, { ...totem, bodyLimit: 512 }, (req, reply) => {
      reply.header('Cache-Control', 'no-store')
      return usarCodigoRetirada(empresa(req), req.idDoUsuario!, req.body, acao === 'confirmar')
    })
  }
}
