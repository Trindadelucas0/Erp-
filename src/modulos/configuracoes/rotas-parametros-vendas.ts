import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { clientePrisma as db } from '../../compartilhado/banco-dados/cliente-prisma.js'
import { registrarAuditoria } from '../../compartilhado/auditoria/registrar-auditoria.js'
import { ErroDaAplicacao } from '../../compartilhado/erros/ErroDaAplicacao.js'
import { middlewareDeAutenticacao } from '../../infraestrutura/autenticacao/middleware-de-autenticacao.js'
import { middlewareDeAutorizacaoQualquer } from '../../infraestrutura/autenticacao/middleware-de-autorizacao.js'
import { middlewareEmpresaAtiva } from '../../infraestrutura/autenticacao/middleware-empresa-ativa.js'
import { middlewareSomenteAdmin } from '../../infraestrutura/autenticacao/middleware-somente-admin.js'

const entrada = z.object({
  diasMaximoEntrega: z.number().int().min(0).max(365),
  permitirClienteSemCadastro: z.boolean(),
  permitirVendaPessoaFisica: z.boolean(),
  validadeOrcamentoDias: z.number().int().min(1).max(3650),
  diasRetirada: z.number().int().min(0).max(365),
  acaoRetiradaVencida: z.enum(['bloquear_supervisor', 'devolver_credito']),
  regrasPagamento: z.object({ travarFormaMaisCara: z.boolean(), travarCreditoDeFormaMaisCara: z.boolean() }).strict(),
  horasEsperaPagamento: z.number().int().min(0).max(8760),
}).strict()

function empresa(req: FastifyRequest) {
  if (!req.empresaAtivaId) throw new ErroDaAplicacao('Selecione a empresa ativa.', 400)
  return req.empresaAtivaId
}

function resposta(registro: {
  diasMaximoEntrega: number; permitirClienteSemCadastro: boolean; permitirVendaPessoaFisica: boolean;
  validadeOrcamentoDias: number; diasRetirada: number; acaoRetiradaVencida: string;
  travarFormaMaisCara: boolean; travarCreditoDeFormaMaisCara: boolean; horasEsperaPagamento: number;
} | null) {
  return { parametros: {
    diasMaximoEntrega: registro?.diasMaximoEntrega ?? 30,
    permitirClienteSemCadastro: registro?.permitirClienteSemCadastro ?? true,
    permitirVendaPessoaFisica: registro?.permitirVendaPessoaFisica ?? true,
    validadeOrcamentoDias: registro?.validadeOrcamentoDias ?? 14,
    diasRetirada: registro?.diasRetirada ?? 7,
    acaoRetiradaVencida: registro?.acaoRetiradaVencida ?? 'bloquear_supervisor',
    regrasPagamento: {
      travarFormaMaisCara: registro?.travarFormaMaisCara ?? true,
      travarCreditoDeFormaMaisCara: registro?.travarCreditoDeFormaMaisCara ?? true,
    },
    horasEsperaPagamento: registro?.horasEsperaPagamento ?? 0,
  } }
}

export async function rotasParametrosVendas(app: FastifyInstance) {
  const auth = [middlewareDeAutenticacao, middlewareEmpresaAtiva]
  app.get('/parametros-vendas', { preHandler: [...auth, middlewareDeAutorizacaoQualquer('vendas:view', 'clientes:view')] }, async (req) => {
    const registro = await db.parametrizacaoCustoVenda.findUnique({ where: { companyId: empresa(req) } })
    return resposta(registro)
  })
  app.put('/parametros-vendas', { preHandler: [...auth, middlewareSomenteAdmin], bodyLimit: 2048 }, async (req) => {
    const validacao = entrada.safeParse(req.body)
    if (!validacao.success) throw new ErroDaAplicacao('Confira os parâmetros de vendas.', 400)
    const companyId = empresa(req)
    const { regrasPagamento, ...dados } = validacao.data
    const registro = await db.parametrizacaoCustoVenda.upsert({
      where: { companyId },
      create: { companyId, ...dados, ...regrasPagamento },
      update: { ...dados, ...regrasPagamento },
    })
    await registrarAuditoria({ usuarioId: req.idDoUsuario!, acao: 'atualizar', entidade: 'ParametrizacaoCustoVenda',
      entidadeId: registro.id, valoresDepois: { parametrosVendas: resposta(registro).parametros } })
    return resposta(registro)
  })
}
