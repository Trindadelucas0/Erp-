import type { FastifyInstance, FastifyRequest } from 'fastify'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { clientePrisma as db } from '../../compartilhado/banco-dados/cliente-prisma.js'
import { registrarAuditoria } from '../../compartilhado/auditoria/registrar-auditoria.js'
import { ErroDaAplicacao } from '../../compartilhado/erros/ErroDaAplicacao.js'
import { middlewareDeAutenticacao } from '../../infraestrutura/autenticacao/middleware-de-autenticacao.js'
import { middlewareDeAutorizacao } from '../../infraestrutura/autenticacao/middleware-de-autorizacao.js'
import { middlewareEmpresaAtiva } from '../../infraestrutura/autenticacao/middleware-empresa-ativa.js'
import { middlewareSomenteAdmin } from '../../infraestrutura/autenticacao/middleware-somente-admin.js'

const competencia = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/)
const valor = z.number().finite().min(0).max(1_000_000_000)
const entrada = z.object({ competencia, geral: valor.nullable(), porVendedor: z.record(z.string().uuid(), valor), observacoes: z.string().max(1000) }).strict()
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const arredondar = (n: number) => Math.round(n * 100) / 100

function empresa(req: FastifyRequest) {
  if (!req.empresaAtivaId) throw new ErroDaAplicacao('Selecione a empresa ativa.', 400)
  return req.empresaAtivaId
}

function mapa(bruto: unknown): Record<string, number> {
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return {}
  return Object.fromEntries(Object.entries(bruto).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)))
}

function meta(registro: { competencia: string; geral: Prisma.Decimal | null; porVendedor: Prisma.JsonValue; observacoes: string; updatedAt: Date; atualizadoPor: string | null } | null, mes: string) {
  return registro ? { competencia: registro.competencia, geral: registro.geral == null ? null : Number(registro.geral),
    porVendedor: mapa(registro.porVendedor), observacoes: registro.observacoes,
    atualizadoEm: registro.updatedAt.toISOString(), atualizadoPor: registro.atualizadoPor } :
    { competencia: mes, geral: null, porVendedor: {} as Record<string, number>, observacoes: '' }
}

function progresso(alvo: number | null, realizado: number, mes: string) {
  const dataHoje = hoje(), dias = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0).getDate()
  const percentual = alvo && alvo > 0 ? arredondar(realizado / alvo * 100) : null
  const diasRestantes = Math.max(1, dias - Number(dataHoje.slice(8, 10)) + 1)
  return { meta: alvo, realizado, percentual,
    projecao: mes < dataHoje.slice(0, 7) ? realizado : mes > dataHoje.slice(0, 7) ? null : arredondar(realizado / Number(dataHoje.slice(8, 10)) * dias),
    faltaPorDia: alvo == null ? null : mes < dataHoje.slice(0, 7) ? null : arredondar(Math.max(0, alvo - realizado) / diasRestantes) }
}

async function realizado(companyId: string, mes: string) {
  const inicio = new Date(`${mes}-01T03:00:00Z`)
  const fim = new Date(inicio)
  fim.setUTCMonth(fim.getUTCMonth() + 1)
  const [vendas, devolucoes] = await Promise.all([
    db.vendaCaixa.findMany({ where: { companyId, status: 'paga', pagaEm: { gte: inicio, lt: fim } },
      select: { orcamento: { select: { vendedorId: true, pedidoVenda: { select: { itens: { select: { total: true } } } } } } } }),
    db.devolucaoVenda.findMany({ where: { companyId, status: 'recebida', recebidaEm: { gte: inicio, lt: fim } },
      select: { venda: { select: { orcamento: { select: { vendedorId: true } } } }, itens: { select: { valor: true } } } }),
  ])
  const porVendedor = new Map<string, number>()
  for (const venda of vendas) {
    const id = venda.orcamento?.vendedorId
    if (!id) continue
    const valor = venda.orcamento?.pedidoVenda?.itens.reduce((s, item) => s + Number(item.total), 0) ?? 0
    porVendedor.set(id, (porVendedor.get(id) ?? 0) + valor)
  }
  for (const devolucao of devolucoes) {
    const id = devolucao.venda.orcamento?.vendedorId
    if (!id) continue
    porVendedor.set(id, (porVendedor.get(id) ?? 0) - devolucao.itens.reduce((s, item) => s + Number(item.valor), 0))
  }
  return { geral: arredondar([...porVendedor.values()].reduce((s, n) => s + n, 0)),
    porVendedor: Object.fromEntries([...porVendedor].map(([id, n]) => [id, arredondar(n)])) }
}

export async function rotasMetasVendas(app: FastifyInstance) {
  const auth = [middlewareDeAutenticacao, middlewareEmpresaAtiva]
  app.get('/configuracoes/metas-vendas', { preHandler: [...auth, middlewareSomenteAdmin] }, async (req) => {
    const parsed = z.object({ competencia }).safeParse(req.query)
    if (!parsed.success) throw new ErroDaAplicacao('Informe um mês válido.', 400)
    const companyId = empresa(req), mes = parsed.data.competencia
    const anteriorData = new Date(`${mes}-01T00:00:00Z`)
    anteriorData.setUTCMonth(anteriorData.getUTCMonth() - 1)
    const mesAnterior = anteriorData.toISOString().slice(0, 7)
    const [atual, anterior, vendas, membros] = await Promise.all([
      db.metaVendasMes.findUnique({ where: { companyId_competencia: { companyId, competencia: mes } } }),
      db.metaVendasMes.findUnique({ where: { companyId_competencia: { companyId, competencia: mesAnterior } } }),
      realizado(companyId, mes),
      db.userCompany.findMany({ where: { companyId }, select: { userId: true, user: { select: { name: true } } } }),
    ])
    const configurada = meta(atual, mes)
    const progressoPorVendedor = Object.fromEntries(membros.map((m) => [m.userId,
      progresso(configurada.porVendedor[m.userId] ?? null, vendas.porVendedor[m.userId] ?? 0, mes)]))
    return { meta: configurada, anterior: anterior ? meta(anterior, mesAnterior) : null, realizado: vendas,
      progressoGeral: progresso(configurada.geral, vendas.geral, mes), progressoPorVendedor,
      vendedores: membros.map((m) => ({ id: m.userId, nome: m.user.name, cargo: '',
        ehVendedor: m.userId in configurada.porVendedor || m.userId in vendas.porVendedor })) }
  })
  app.put('/configuracoes/metas-vendas', { preHandler: [...auth, middlewareSomenteAdmin], bodyLimit: 8192 }, async (req) => {
    const parsed = entrada.safeParse(req.body)
    if (!parsed.success) throw new ErroDaAplicacao('Confira as metas de vendas.', 400)
    const companyId = empresa(req), dados = parsed.data
    const vinculados = await db.userCompany.count({ where: { companyId, userId: { in: Object.keys(dados.porVendedor) } } })
    if (vinculados !== Object.keys(dados.porVendedor).length) throw new ErroDaAplicacao('Vendedor não pertence à empresa ativa.', 400)
    const registro = await db.metaVendasMes.upsert({ where: { companyId_competencia: { companyId, competencia: dados.competencia } },
      create: { companyId, competencia: dados.competencia, geral: dados.geral, porVendedor: dados.porVendedor, observacoes: dados.observacoes, atualizadoPor: req.idDoUsuario! },
      update: { geral: dados.geral, porVendedor: dados.porVendedor, observacoes: dados.observacoes, atualizadoPor: req.idDoUsuario! } })
    await registrarAuditoria({ usuarioId: req.idDoUsuario!, entidade: 'MetaVendasMes', entidadeId: registro.id,
      acao: 'atualizar', valoresDepois: { competencia: dados.competencia, geral: dados.geral } })
    return { meta: meta(registro, dados.competencia) }
  })
  app.get('/metas-vendas/minha', { preHandler: [...auth, middlewareDeAutorizacao('vendas:view')] }, async (req) => {
    const companyId = empresa(req), mes = hoje().slice(0, 7)
    const [registro, vendas] = await Promise.all([
      db.metaVendasMes.findUnique({ where: { companyId_competencia: { companyId, competencia: mes } } }), realizado(companyId, mes),
    ])
    const alvo = mapa(registro?.porVendedor)[req.idDoUsuario!] ?? null
    const valorRealizado = vendas.porVendedor[req.idDoUsuario!] ?? 0
    const posicao = progresso(alvo, valorRealizado, mes)
    return { meta: alvo, realizado: valorRealizado, percentual: posicao.percentual,
      faltaPorDia: posicao.faltaPorDia, projecao: posicao.projecao }
  })
}
