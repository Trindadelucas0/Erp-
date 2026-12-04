import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ErroDaAplicacao } from '../../compartilhado/erros/ErroDaAplicacao.js'
import { middlewareDeAutenticacao } from '../../infraestrutura/autenticacao/middleware-de-autenticacao.js'
import { middlewareDeAutorizacao } from '../../infraestrutura/autenticacao/middleware-de-autorizacao.js'
import { middlewareEmpresaAtiva } from '../../infraestrutura/autenticacao/middleware-empresa-ativa.js'
import { ajustarEstoqueEndereco, listarEstoqueEnderecos, listarMovimentosEndereco } from './estoque-enderecos.js'

function empresa(req: FastifyRequest) {
  if (!req.empresaAtivaId) throw new ErroDaAplicacao('Selecione uma empresa ativa.', 400)
  return req.empresaAtivaId
}

export async function rotasEstoqueEnderecos(app: FastifyInstance) {
  const auth = [middlewareDeAutenticacao, middlewareEmpresaAtiva]
  const leitura = { preHandler: [...auth, middlewareDeAutorizacao('estoque:view')] }
  app.get('/', leitura, (req) => listarEstoqueEnderecos(empresa(req), req.query))
  app.get('/movimentos', leitura, (req) => listarMovimentosEndereco(empresa(req), req.query))
  app.post('/ajuste', { preHandler: [...auth, middlewareDeAutorizacao('estoque:edit')] },
    (req) => ajustarEstoqueEndereco(empresa(req), req.idDoUsuario!, req.body))
}
