import type { FastifyInstance, FastifyRequest } from 'fastify'
import { clientePrisma as db } from '../../compartilhado/banco-dados/cliente-prisma.js'
import { ErroDaAplicacao } from '../../compartilhado/erros/ErroDaAplicacao.js'
import { middlewareDeAutenticacao } from '../../infraestrutura/autenticacao/middleware-de-autenticacao.js'
import { middlewareDeAutorizacaoQualquer } from '../../infraestrutura/autenticacao/middleware-de-autorizacao.js'
import { middlewareEmpresaAtiva } from '../../infraestrutura/autenticacao/middleware-empresa-ativa.js'

type Registro = { id: string; funcionarioId: string; data: string; batidas: string[]; originais: string[];
  nsr: Record<string, number>; ajustes: { tipo: string; hora: string; motivo: string; por: string; em: string }[] }

export async function rotasRegistrosPontoConsulta(app: FastifyInstance) {
  app.get('/', { preHandler: [middlewareDeAutenticacao, middlewareEmpresaAtiva,
    middlewareDeAutorizacaoQualquer('ponto:view', 'desempenho:view', 'beneficios-rh:view')] }, async (req: FastifyRequest) => {
    const companyId = req.empresaAtivaId
    if (!companyId) throw new ErroDaAplicacao('Selecione a empresa ativa.', 400)
    const [marcacoes, ajustes] = await db.$transaction([
      db.pontoMarcacao.findMany({ where: { companyId }, select: { id: true, funcionarioId: true, dia: true, hora: true,
        numero: true, exclusao: { select: { id: true } } }, orderBy: [{ dia: 'asc' }, { numero: 'asc' }] }),
      db.pontoAjuste.findMany({ where: { companyId }, select: { id: true, funcionarioId: true, dia: true, hora: true,
        tipo: true, motivo: true, usuarioId: true, criadoEm: true }, orderBy: [{ dia: 'asc' }, { criadoEm: 'asc' }] }),
    ])
    const nomes = new Map((await db.user.findMany({ where: { id: { in: [...new Set(ajustes.map((a) => a.usuarioId))] } },
      select: { id: true, name: true } })).map((u) => [u.id, u.name]))
    const registros = new Map<string, Registro>()
    function obter(funcionarioId: string, dia: Date) {
      const data = dia.toISOString().slice(0, 10), chave = `${funcionarioId}:${data}`
      let registro = registros.get(chave)
      if (!registro) {
        registro = { id: chave, funcionarioId, data, batidas: [], originais: [], nsr: {}, ajustes: [] }
        registros.set(chave, registro)
      }
      return registro
    }
    for (const marcacao of marcacoes) {
      const registro = obter(marcacao.funcionarioId, marcacao.dia)
      registro.originais.push(marcacao.hora)
      registro.nsr[marcacao.hora] = marcacao.numero
      if (!marcacao.exclusao) registro.batidas.push(marcacao.hora)
    }
    for (const ajuste of ajustes) {
      const registro = obter(ajuste.funcionarioId, ajuste.dia)
      registro.ajustes.push({ tipo: ajuste.tipo, hora: ajuste.hora, motivo: ajuste.motivo,
        por: nomes.get(ajuste.usuarioId) ?? 'Operador removido', em: ajuste.criadoEm.toISOString() })
      if (ajuste.tipo === 'inclusao') registro.batidas.push(ajuste.hora)
    }
    return { registros: [...registros.values()].map((registro) => ({ ...registro,
      batidas: [...new Set(registro.batidas)].sort(), originais: registro.originais.sort() })) }
  })
}
