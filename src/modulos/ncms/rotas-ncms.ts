import type { FastifyInstance, FastifyRequest } from 'fastify'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { clientePrisma as db } from '../../compartilhado/banco-dados/cliente-prisma.js'
import { ErroDaAplicacao } from '../../compartilhado/erros/ErroDaAplicacao.js'
import { middlewareDeAutenticacao } from '../../infraestrutura/autenticacao/middleware-de-autenticacao.js'
import { middlewareDeAutorizacaoQualquer } from '../../infraestrutura/autenticacao/middleware-de-autorizacao.js'
import { middlewareEmpresaAtiva } from '../../infraestrutura/autenticacao/middleware-empresa-ativa.js'

const id = z.string().uuid()
const percentual = z.preprocess((valor) => valor === '' || valor == null ? null : Number(String(valor).replace(',', '.')),
  z.number().finite().min(0).max(100).nullable())
const campos = z.object({
  cstIcms: z.enum(['00', '20', '40', '41', '60']),
  reducaoBaseIcms: percentual,
  aliquotaIcmsInterna: percentual,
  regimePisCofins: z.enum(['tributado', 'monofasico', 'aliquota_zero', 'isento']),
  cest: z.string().transform((valor) => valor.replace(/\D/g, '')).refine((valor) => !valor || valor.length === 7),
  aliquotaIpi: percentual,
  ativo: z.boolean(),
})
const cadastro = campos.extend({
  codigo: z.string().transform((valor) => valor.replace(/\D/g, '')).refine((valor) => valor.length === 8),
  descricao: z.string().trim().min(1).max(300),
}).strict()
const massa = z.object({ ids: z.array(id).min(1).max(1000), alteracoes: campos.partial().strict() }).strict()

function empresa(req: FastifyRequest) {
  if (!req.empresaAtivaId) throw new ErroDaAplicacao('Selecione a empresa ativa.', 400)
  return req.empresaAtivaId
}

function validar<T extends z.ZodTypeAny>(esquema: T, valor: unknown): z.output<T> {
  const resultado = esquema.safeParse(valor)
  if (!resultado.success) throw new ErroDaAplicacao('Confira os dados do NCM.', 400)
  return resultado.data
}

function conferirCst(cst: string, reducao: number | null) {
  if (cst === '20' && !reducao) throw new ErroDaAplicacao('No CST 20, informe a redução da base.', 400)
}

function resposta(registro: {
  id: string; codigo: string; descricao: string; cstIcms: string; reducaoBaseIcms: Prisma.Decimal;
  aliquotaIcmsInterna: Prisma.Decimal | null; regimePisCofins: string; cest: string;
  aliquotaIpi: Prisma.Decimal; ativo: boolean; createdAt: Date; updatedAt: Date;
}, produtos: number) {
  return { ...registro, reducaoBaseIcms: Number(registro.reducaoBaseIcms),
    aliquotaIcmsInterna: registro.aliquotaIcmsInterna == null ? null : Number(registro.aliquotaIcmsInterna),
    aliquotaIpi: Number(registro.aliquotaIpi), produtos }
}

export async function rotasNcms(app: FastifyInstance) {
  const auth = [middlewareDeAutenticacao, middlewareEmpresaAtiva]
  const ler = { preHandler: [...auth, middlewareDeAutorizacaoQualquer('produtos:view', 'fiscal:view')] }
  const editar = { preHandler: [...auth, middlewareDeAutorizacaoQualquer('produtos:edit', 'fiscal:edit')] }
  app.get('/', ler, async (req) => {
    const companyId = empresa(req)
    const query = validar(z.object({ ativos: z.coerce.number().optional() }), req.query)
    const registros = await db.ncmFiscal.findMany({ where: { companyId, ...(query.ativos === 1 ? { ativo: true } : {}) }, orderBy: { codigo: 'asc' } })
    const usados = await db.produto.groupBy({ by: ['ncm'], where: { companyId, ncm: { in: registros.map((n) => n.codigo) } }, _count: { id: true } })
    const quantidades = new Map(usados.map((u) => [u.ncm, u._count.id]))
    return { ncms: registros.map((n) => resposta(n, quantidades.get(n.codigo) ?? 0)) }
  })
  app.post('/', { ...editar, bodyLimit: 2048 }, async (req, reply) => {
    const companyId = empresa(req)
    const entrada = validar(cadastro, req.body)
    conferirCst(entrada.cstIcms, entrada.reducaoBaseIcms)
    try {
      const registro = await db.ncmFiscal.create({ data: { companyId, ...entrada,
        reducaoBaseIcms: entrada.cstIcms === '20' ? entrada.reducaoBaseIcms ?? 0 : 0,
        aliquotaIpi: entrada.aliquotaIpi ?? 0 } })
      return reply.code(201).send(resposta(registro, 0))
    } catch (erro) {
      if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') throw new ErroDaAplicacao('NCM já cadastrado nesta empresa.', 409)
      throw erro
    }
  })
  app.put('/:id', { ...editar, bodyLimit: 2048 }, async (req) => {
    const companyId = empresa(req), chave = validar(z.object({ id }), req.params).id
    const entrada = validar(cadastro, req.body)
    conferirCst(entrada.cstIcms, entrada.reducaoBaseIcms)
    const resultado = await db.ncmFiscal.updateMany({ where: { id: chave, companyId }, data: {
      ...entrada, reducaoBaseIcms: entrada.cstIcms === '20' ? entrada.reducaoBaseIcms ?? 0 : 0,
      aliquotaIpi: entrada.aliquotaIpi ?? 0,
    } })
    if (!resultado.count) throw new ErroDaAplicacao('NCM não encontrado.', 404)
    return db.ncmFiscal.findFirstOrThrow({ where: { id: chave, companyId } })
  })
  app.delete('/:id', editar, async (req) => {
    const companyId = empresa(req), chave = validar(z.object({ id }), req.params).id
    const atual = await db.ncmFiscal.findFirst({ where: { companyId, id: chave } })
    if (!atual) throw new ErroDaAplicacao('NCM não encontrado.', 404)
    const usados = await db.produto.count({ where: { companyId, ncm: atual.codigo } })
    if (usados) throw new ErroDaAplicacao('Este NCM está em uso por produtos.', 409)
    await db.ncmFiscal.delete({ where: { companyId_id: { companyId, id: chave } } })
    return { ok: true }
  })
  app.post('/em-massa', { ...editar, bodyLimit: 32768 }, async (req) => {
    const companyId = empresa(req)
    const { ids, alteracoes } = validar(massa, req.body)
    if (!Object.keys(alteracoes).length) throw new ErroDaAplicacao('Selecione ao menos um campo.', 400)
    return db.$transaction(async (tx) => {
      const registros = await tx.ncmFiscal.findMany({ where: { companyId, id: { in: [...new Set(ids)] } } })
      if (registros.length !== new Set(ids).size) throw new ErroDaAplicacao('NCM não encontrado nesta empresa.', 404)
      for (const atual of registros) {
        const cst = alteracoes.cstIcms ?? atual.cstIcms
        const reducao = cst === '20' ? alteracoes.reducaoBaseIcms ?? Number(atual.reducaoBaseIcms) : 0
        conferirCst(cst, reducao)
        await tx.ncmFiscal.update({ where: { companyId_id: { companyId, id: atual.id } }, data: {
          ...alteracoes, reducaoBaseIcms: reducao,
          aliquotaIpi: alteracoes.aliquotaIpi ?? undefined,
        } })
      }
      return { alterados: registros.length }
    })
  })
}
