import type { FastifyInstance, FastifyRequest } from 'fastify'
import { clientePrisma as db } from '../../compartilhado/banco-dados/cliente-prisma.js'
import { ErroDaAplicacao } from '../../compartilhado/erros/ErroDaAplicacao.js'
import { middlewareDeAutenticacao } from '../../infraestrutura/autenticacao/middleware-de-autenticacao.js'
import { middlewareDeAutorizacaoQualquer } from '../../infraestrutura/autenticacao/middleware-de-autorizacao.js'
import { middlewareEmpresaAtiva } from '../../infraestrutura/autenticacao/middleware-empresa-ativa.js'

export async function rotasRegrasSalarioConsulta(app: FastifyInstance) {
  app.get('/', { preHandler: [middlewareDeAutenticacao, middlewareEmpresaAtiva,
    middlewareDeAutorizacaoQualquer('salarios-rh:view', 'pessoas:view', 'beneficios-rh:view')] }, async (req: FastifyRequest) => {
    if (!req.empresaAtivaId) throw new ErroDaAplicacao('Selecione a empresa ativa.', 400)
    const mes = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7)
    const salarios = await db.salarioCargoRh.findMany({ where: { companyId: req.empresaAtivaId, vigencia: { lte: mes } },
      include: { cargo: { select: { nome: true } } }, orderBy: { vigencia: 'desc' } })
    const porCargo = new Map<string, (typeof salarios)[number]>()
    for (const salario of salarios) if (!porCargo.has(salario.cargoId)) porCargo.set(salario.cargoId, salario)
    return { regras: [...porCargo.values()].map((salario) => ({ id: salario.id, nome: salario.cargo.nome,
      cargoIds: [salario.cargoId], cargoId: salario.cargoId, base: 'fixo', valorFixo: Number(salario.valor),
      regraComissaoId: null, valeAlimentacaoDia: null, adicionais: [], ativo: true })) }
  })
}
